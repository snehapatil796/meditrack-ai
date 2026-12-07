#include <Wire.h>
#include <RTClib.h>
#include <Servo.h>
#include <LiquidCrystal_I2C.h>

const int PIN_SERVO  = 9;
const int PIN_IR     = 2;
const int PIN_BUZZER = 3;
const int PIN_RED    = 4;
const int PIN_YELLOW = 5;
const int PIN_GREEN  = 6;

RTC_DS3231 rtc;
Servo dispenserServo;
LiquidCrystal_I2C lcd(0x27, 16, 2);
bool triggered = false;

void setup() {
  Serial.begin(9600);
  pinMode(PIN_IR, INPUT);
  pinMode(PIN_BUZZER, OUTPUT);
  pinMode(PIN_RED, OUTPUT);
  pinMode(PIN_YELLOW, OUTPUT);
  pinMode(PIN_GREEN, OUTPUT);
  dispenserServo.attach(PIN_SERVO);
  dispenserServo.write(0);
  lcd.init();
  lcd.backlight();
  lcd.print("MEDITRACK READY");
  rtc.begin();
}

void loop() {
  DateTime now = rtc.now();
  if (now.hour() == 8 && now.minute() == 0 && !triggered) {
    triggered = true;
    digitalWrite(PIN_RED, HIGH);
    tone(PIN_BUZZER, 880, 1500);
    dispenserServo.write(90);
    lcd.setCursor(0, 1);
    lcd.print("DOSE DISPENSED");
    Serial.println("EVENT:DISPENSED");
  }

  if (triggered && digitalRead(PIN_IR) == LOW) {
    digitalWrite(PIN_RED, LOW);
    digitalWrite(PIN_YELLOW, HIGH);
    lcd.setCursor(0, 1);
    lcd.print("HAND DETECTED ");
    Serial.println("EVENT:IR_HAND_DETECTED");
    delay(2000);
  }
  delay(400);
}
