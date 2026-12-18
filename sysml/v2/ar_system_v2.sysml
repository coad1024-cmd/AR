package ARSystemV2 {
    private import ScalarValues::*;
    private import Views::*;

    /* ========================================================================
     * 1. COUPLED VANTRO X1 ESPRESSO HARDWARE SYSTEM
     * ======================================================================== */
    package VantroX1System {
        private import ScalarValues::*;

        // Typed Port Definitions & Flow Items
        item def ACPower230V;
        item def PressurizedWater;
        item def ThermalFeedback;
        item def LogicSignal;

        port def AC230VPort {
            out item ac : ACPower230V;
        }
        port def HydraulicPort {
            out item water : PressurizedWater;
        }
        port def ThermalSensePort {
            out item ntc : ThermalFeedback;
        }

        // Parametric Physics Calculations
        calc def BleedTauCalc {
            in r_kOhm : Real;
            in c_uF : Real;
            return : Real = (r_kOhm * 1000.0) * (c_uF * 0.000001);
        }

        calc def HeaterPowerCalc {
            in vMains : Real;
            in rHeater : Real;
            in duty : Real;
            return : Real = duty * (vMains * vMains) / rHeater;
        }

        calc def NtcAdcVoltageCalc {
            in v3v3 : Real;
            in rNtc_kOhm : Real;
            in r6_kOhm : Real;
            return : Real = v3v3 * rNtc_kOhm / (rNtc_kOhm + r6_kOhm);
        }

        // Subsystems & Discrete Components
        part def MainControlPCB {
            attribute vMains : Real default = 230.0;
            attribute cx1_uF : Real default = 0.22;
            attribute r1_kOhm : Real default = 470.0;
            attribute r6_kOhm : Real default = 10.0;
            attribute v3v3 : Real default = 3.3;
            attribute rNtcAt92C_kOhm : Real default = 8.8;
            attribute bleedTau_s : Real = BleedTauCalc(r1_kOhm, cx1_uF);
            attribute adcAt92C_V : Real = NtcAdcVoltageCalc(v3v3, rNtcAt92C_kOhm, r6_kOhm);

            port acOut : AC230VPort;
            port ntcIn : ~ThermalSensePort;

            constraint bleedLimit { bleedTau_s <= 1.0 }
            constraint adcMidRange { adcAt92C_V > 0.5 and adcAt92C_V < 2.8 }
        }

        part def ThermoblockHeater {
            attribute vMains : Real default = 230.0;
            attribute heaterOhm : Real default = 35.3;
            attribute duty : Real default = 1.0;
            attribute powerWatts : Real = HeaterPowerCalc(vMains, heaterOhm, duty);
            attribute brewTargetC : Real default = 92.0;
            attribute klixonCutoffC : Real default = 165.0;

            port acIn : ~AC230VPort;
            port waterIn : ~HydraulicPort;
            port brewOut : HydraulicPort;
            port ntcOut : ThermalSensePort;

            constraint cutoffSafe { klixonCutoffC > brewTargetC and klixonCutoffC <= 192.0 }
        }

        part def VibrationPump {
            attribute maxPressureBar : Real default = 20.0;
            attribute opvCrackBar : Real default = 12.0;
            attribute coilOhm : Real default = 210.0;
            attribute has1N4007Diode : Boolean default = true;

            port hydOut : HydraulicPort;

            constraint opvWithinPump { opvCrackBar <= maxPressureBar and opvCrackBar >= 9.0 }
        }

        // System-Level Integration & State Machine
        part def VantroEspressoMachine {
            part pcb : MainControlPCB;
            part thermoblock : ThermoblockHeater;
            part pump : VibrationPump;

            connection mainsToHeater connect pcb.acOut to thermoblock.acIn;
            connection pumpToHeater connect pump.hydOut to thermoblock.waterIn;
            connection ntcFeedback connect thermoblock.ntcOut to pcb.ntcIn;

            attribute def StartHeatSig;
            attribute def TargetTempReachedSig;
            attribute def OverTempTripSig;
            attribute def StopBrewSig;

            state def BrewModes {
                entry; then Standby;
                state Standby;
                state Preheating;
                state Brewing;
                state ThermalFaultCutoff;

                transition StartHeat
                    first Standby
                    accept StartHeatSig
                    then Preheating;
                transition ReadyToBrew
                    first Preheating
                    accept TargetTempReachedSig
                    then Brewing;
                transition OverTempTrip
                    first Preheating
                    accept OverTempTripSig
                    then ThermalFaultCutoff;
                transition StopBrew
                    first Brewing
                    accept StopBrewSig
                    then Standby;
            }
            exhibit state brewModes : BrewModes;
        }

        // Requirements
        requirement def <'REQ-PWR-01'> BleedDischargeReq {
            doc /* X2 capacitor CX1 bleed time constant tau must be <= 1.0 s. */
            subject p : MainControlPCB;
            require constraint { p.bleedTau_s <= 1.0 }
        }

        requirement def <'REQ-THM-01'> HeaterPowerReq {
            doc /* 1500W thermoblock rated within 1400W..1600W at 230VAC. */
            subject h : ThermoblockHeater;
            require constraint { h.powerWatts >= 1400.0 and h.powerWatts <= 1600.0 }
        }

        requirement def <'REQ-HYD-01'> BrewPressureCapReq {
            doc /* OPV crack pressure must stay <= 20-bar pump rating with 1N4007 diode active. */
            subject pmp : VibrationPump;
            require constraint { pmp.opvCrackBar <= pmp.maxPressureBar and pmp.has1N4007Diode }
        }

        // Concrete Baseline Instance + Satisfy Proofs
        part vantroX1 : VantroEspressoMachine;
        requirement bleedReq : BleedDischargeReq;
        requirement heaterReq : HeaterPowerReq;
        requirement pressureReq : BrewPressureCapReq;

        satisfy bleedReq by vantroX1.pcb;
        satisfy heaterReq by vantroX1.thermoblock;
        satisfy pressureReq by vantroX1.pump;
    }

    /* ========================================================================
     * 2. SCALE-INVARIANT AR GESTURE PHYSICS CONTROLLER
     * ======================================================================== */
    package GesturePhysicsSystem {
        private import ScalarValues::*;

        calc def NormalizedPinchRatioCalc {
            in pinchMetricDist : Real;
            in palmScale : Real;
            return : Real = pinchMetricDist / palmScale;
        }

        calc def ClutchedOrbitDeltaCalc {
            in dx : Real;
            in gainRad : Real;
            return : Real = dx * gainRad;
        }

        part def GestureController {
            attribute palmScale : Real default = 0.22;
            attribute pinchMetricDist : Real default = 0.055;
            attribute pinchRatio : Real = NormalizedPinchRatioCalc(pinchMetricDist, palmScale);
            attribute pinchLockRatio : Real default = 0.32;
            attribute pinchReleaseRatio : Real default = 0.46;
            attribute fistDwellThreshold_s : Real default = 0.40;
            attribute oneEuroMinCutoff_Hz : Real default = 1.2;
            attribute oneEuroBeta : Real default = 0.08;
            attribute orbitGainRad : Real default = 4.5;
            attribute sampleOrbitDeltaRad : Real = ClutchedOrbitDeltaCalc(0.10, orbitGainRad);

            attribute def HandDetectedSig;
            attribute def PinchLockedSig;
            attribute def PinchReleasedSig;
            attribute def OpenPalmSig;
            attribute def TwoHandsSig;
            attribute def FistStartSig;
            attribute def FistDwellElapsedSig;

            state def GestureModes {
                entry; then Idle;
                state Idle;
                state Hover;
                state PinchGrab;
                state ClutchedOrbit;
                state TwoHandExplode;
                state FistDwellHold;
                state TriggerReassemble;

                transition OnHand
                    first Idle
                    accept HandDetectedSig
                    then Hover;
                transition OnPinchLock
                    first Hover
                    accept PinchLockedSig
                    then PinchGrab;
                transition OnPinchRelease
                    first PinchGrab
                    accept PinchReleasedSig
                    then Hover;
                transition OnOpenPalm
                    first Hover
                    accept OpenPalmSig
                    then ClutchedOrbit;
                transition OnTwoHands
                    first Hover
                    accept TwoHandsSig
                    then TwoHandExplode;
                transition OnFistStart
                    first Hover
                    accept FistStartSig
                    then FistDwellHold;
                transition OnFistComplete
                    first FistDwellHold
                    accept FistDwellElapsedSig
                    then TriggerReassemble;
                transition OnResetHover
                    first TriggerReassemble
                    then Hover;
            }
            exhibit state gestureModes : GestureModes;

            constraint validPinchLock { pinchRatio <= pinchLockRatio }
        }

        requirement def <'REQ-GST-01'> PinchHysteresisReq {
            doc /* Release threshold must exceed lock threshold by >= 0.12 palm-widths to prevent chatter. */
            subject g : GestureController;
            require constraint { (g.pinchReleaseRatio - g.pinchLockRatio) >= 0.12 and g.pinchLockRatio > 0.0 }
        }

        requirement def <'REQ-GST-02'> FistDwellSafetyReq {
            doc /* Fist reassembly dwell must be >= 0.40 s to block 1-frame foreshortening wipeouts. */
            subject g : GestureController;
            require constraint { g.fistDwellThreshold_s >= 0.40 }
        }

        requirement def <'REQ-GST-03'> OneEuroFilterBoundReq {
            doc /* One-Euro min cutoff must stay within [0.5, 3.0] Hz for steady hover without sluggish lag. */
            subject g : GestureController;
            require constraint { g.oneEuroMinCutoff_Hz >= 0.5 and g.oneEuroMinCutoff_Hz <= 3.0 }
        }

        part controller : GestureController;
        requirement hystReq : PinchHysteresisReq;
        requirement dwellReq : FistDwellSafetyReq;
        requirement filterReq : OneEuroFilterBoundReq;

        satisfy hystReq by controller;
        satisfy dwellReq by controller;
        satisfy filterReq by controller;
    }

    /* ========================================================================
     * 3. RENDERABLE ARCHITECTURE & STATE VIEWS
     * ======================================================================== */
    view vantroInterconnection {
        expose VantroX1System::VantroEspressoMachine::*;
        render Views::asInterconnectionDiagram;
    }

    view systemTree {
        expose VantroX1System::*;
        expose GesturePhysicsSystem::*;
        render Views::asTreeDiagram;
    }
}
