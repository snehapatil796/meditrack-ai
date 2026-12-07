# MediTrack AI Hardware Circuit Wiring Guide

## Components
- ESP32 DevKit v1 (or Arduino Uno + ESP-01/GSM module)
- DS3231 RTC Module (I2C)
- 16x2 LCD Display with I2C Backpack (0x27)
- SG90 Micro Servo Motor
- IR Obstacle / Proximity Sensor Module
- Active Piezo Buzzer
- 3x LEDs (Red, Yellow, Green) with 220-ohm current-limiting resistors

## Pin Mapping (ESP32)
| Component | Signal Pin | ESP32 GPIO | Notes |
| --- | --- | --- | --- |
| DS3231 RTC + I2C LCD | SDA / SCL | GPIO 21 / GPIO 22 | Shared I2C Bus (3.3V/5V logic) |
| SG90 Servo | PWM | GPIO 13 | Rotates 0° -> 90° to release compartment |
| IR Sensor | OUT | GPIO 14 | Active LOW when hand approaches tray |
| Piezo Buzzer | + | GPIO 27 | Audible reminder tone |
| Red LED | Anode | GPIO 25 | Indicates dose awaiting confirmation |
| Yellow LED | Anode | GPIO 26 | Indicates IR hand interaction detected |
| Green LED | Anode | GPIO 33 | Indicates confirmed intake via app |

## Safety Rule
Physical dispensing (Servo) and proximity detection (IR) must never be recorded as confirmed swallowing. Final confirmation requires explicit user action in the web/mobile app.
