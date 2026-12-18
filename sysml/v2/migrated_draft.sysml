package ARSystemModelV1 {
    package V1Types {
        attribute def Real;
        attribute def Boolean;
        attribute def Voltage_V :> ScalarValues::Real {
            @MigrationMetadata::AppliedStereotype {
                stereotype = "ValueType";
                tags = "unit = V1Types::volt";
            }
        }
        attribute def Resistance_Ohm;
        attribute def Capacitance_uF;
        attribute def Power_W;
        attribute def Pressure_Bar :> ScalarValues::Real {
            @MigrationMetadata::AppliedStereotype {
                stereotype = "ValueType";
                tags = "unit = V1Types::bar";
            }
        }
        attribute def Time_s;
        /* not migrated: «Unit» InstanceSpecification 'volt' — units and quantity kinds are not migrated; use the SI and ISQ libraries; applied stereotypes «Unit» */
        /* not migrated: «Unit» InstanceSpecification 'bar' — units and quantity kinds are not migrated; use the SI and ISQ libraries; applied stereotypes «Unit» */
    }
    package VantroX1System {
        port def AC230VPort;
        port def HydraulicPort;
        port def ThermalSensePort;
        part def MainControlPCB {
            attribute vMains : V1Types::Voltage_V;
            attribute cx1_uF : V1Types::Capacitance_uF;
            attribute r1_kOhm : V1Types::Resistance_Ohm;
            attribute r6_kOhm : V1Types::Resistance_Ohm;
            attribute v3v3 : V1Types::Voltage_V;
            attribute bleedTau_s : V1Types::Time_s;
            port acOut : AC230VPort;
            port ntcIn : ThermalSensePort;
            satisfy requirement satisfyBleed :> BleedDischargeReq;
        }
        part def ThermoblockHeater {
            attribute heaterOhm : V1Types::Resistance_Ohm;
            attribute powerWatts : V1Types::Power_W;
            attribute blockTempC : V1Types::Real;
            attribute klixonCutoffC : V1Types::Real;
            port acIn : AC230VPort;
            port waterIn : HydraulicPort;
            port brewOut : HydraulicPort;
            port ntcOut : ThermalSensePort;
        }
        part def VibrationPump {
            attribute maxPressureBar : V1Types::Pressure_Bar;
            attribute opvCrackBar : V1Types::Pressure_Bar;
            attribute has1N4007Diode : V1Types::Boolean;
            port hydOut : HydraulicPort;
            satisfy requirement satisfyPressure :> BrewPressureCapReq;
        }
        part def VantroEspressoMachine {
            part pcb : MainControlPCB;
            part thermoblock : ThermoblockHeater;
            part pump : VibrationPump;
            connection mainsToHeater connect pcb.acOut to thermoblock.acIn;
            connection pumpToHeater connect pump.hydOut to thermoblock.waterIn;
            connection ntcFeedback connect thermoblock.ntcOut to pcb.ntcIn;
            state def BrewModes {
                /* the region has no initial pseudostate: nothing enters it */
                state Standby;
                state Preheating;
                state Brewing;
                state ThermalFaultCutoff;
                transition StartHeat first Standby then Preheating;
                transition ReadyToBrew first Preheating then Brewing;
                transition OverTempTrip first Preheating then ThermalFaultCutoff;
            }
        }
        constraint def BleedTimeLaw {
            in attribute r_kOhm : V1Types::Resistance_Ohm[1];
            in attribute c_uF : V1Types::Capacitance_uF[1];
            in attribute tau_s : V1Types::Time_s[1];
            /* not migrated:  'tauEq' {SysML} tau_s == (r_kOhm * 1000.0) * (c_uF * 0.000001) — opaque expression names tau_s, which nothing visible from VantroX1System::BleedTimeLaw is called (language SysML) */
        }
        requirement <'REQ-PWR-01'> BleedDischargeReq {
            doc /* X2 capacitor bleed time constant tau must be <= 1.0 s. */
        }
        requirement <'REQ-HYD-01'> BrewPressureCapReq {
            doc /* OPV crack pressure must stay <= pump max pressure (20 bar). */
        }
    }
    package GesturePhysicsSystem {
        part def GestureController {
            attribute palmScale : V1Types::Real;
            attribute pinchMetricDist : V1Types::Real;
            attribute pinchRatio : V1Types::Real;
            attribute pinchLockRatio : V1Types::Real;
            attribute pinchReleaseRatio : V1Types::Real;
            attribute fistDwellThreshold_s : V1Types::Time_s;
            attribute oneEuroMinCutoff_Hz : V1Types::Real;
            state def GestureModes {
                /* the region has no initial pseudostate: nothing enters it */
                state Idle;
                state Hover;
                state PinchGrab;
                state ClutchedOrbit;
                state TwoHandExplode;
                state FistDwellHold;
                state TriggerReassemble;
                transition HandDetected first Idle then Hover;
                transition PinchLock first Hover then PinchGrab;
                transition PinchRelease first PinchGrab then Hover;
                transition OpenPalm first Hover then ClutchedOrbit;
                transition SecondHand first Hover then TwoHandExplode;
                transition FistStart first Hover then FistDwellHold;
                transition FistDwellComplete first FistDwellHold then TriggerReassemble;
            }
            satisfy requirement satisfyHyst :> PinchHysteresisReq;
            satisfy requirement satisfyDwell :> FistDwellSafetyReq;
        }
        requirement <'REQ-GST-01'> PinchHysteresisReq {
            doc /* Pinch release ratio must exceed pinch lock ratio by >= 0.12 palm-widths. */
        }
        requirement <'REQ-GST-02'> FistDwellSafetyReq {
            doc /* Fist reassembly must require dwell >= 0.40 s to prevent 1-frame wipeouts. */
        }
    }
}
