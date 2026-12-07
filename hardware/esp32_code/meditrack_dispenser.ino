#include <WiFi.h>
#include <HTTPClient.h>
#include <Wire.h>
#include <RTClib.h>
#include <ESP32Servo.h>
#include <LiquidCrystal_I2C.h>

const char* WIFI_SSID = "YOUR_WIFI_SSID";
const char* WIFI_PASS = "YOUR_WIFI_PASSWORD";
const char* API_URL   = "http://YOUR_SERVER_IP:3000/api/iot/event";
const char* AUTH_TOKEN = "YOUR_BEARER_TOKEN";

const int PIN_SERVO  = 13;
const int PIN_IR     = 14;
const int PIN_BUZZER = 27;
const int PIN_RED    = 25;
const int PIN_YELLOW = 26;
const int PIN_GREEN  = 33;

RTC_DS3231 rtc;
Servo pillServo;
LiquidCrystal_I2C lcd(0x27, 16, 2);

bool doseDispensed = false;
bool handDetected = false;

void postTelemetry(String eventType, String sensorState, String ledState, String lcdMsg) {
  if (WiFi.status() != WL_CONNECTED) return;
  HTTPClient http;
  http.begin(API_URL);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("Authorization", String("Bearer ") + AUTH_TOKEN);
  String payload = "{\"eventType\":\"" + eventType + "\",\"sensorState\":\"" + sensorState + "\",\"ledState\":\"" + ledState + "\",\"lcdMessage\":\"" + lcdMsg + "\"}";
  http.POST(payload);
  http.end();
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_IR, INPUT);
  pinMode(PIN_BUZZER, OUTPUT);
  pinMode(PIN_RED, OUTPUT);
  pinMode(PIN_YELLOW, OUTPUT);
  pinMode(PIN_GREEN, OUTPUT);

  pillServo.attach(PIN_SERVO);
  pillServo.write(0);

  lcd.init();
  lcd.backlight();
  lcd.setCursor(0, 0);
  lcd.print("MEDITRACK ESP32");

  WiFi.begin(WIFI_SSID, WIFI_PASS);
  rtc.begin();
}

void loop() {
  DateTime now = rtc.now();
  if (now.hour() == 8 && now.minute() == 0 && !doseDispensed) {
    // 1. Trigger Alarm & Dispense (Not proof of ingestion)
    digitalWrite(PIN_RED, HIGH);
    tone(PIN_BUZZER, 1000, 1000);
    pillServo.write(90);
    lcd.setCursor(0, 1);
    lcd.print("AWAIT CONFIRM   ");
    postTelemetry("Compartment Dispensed", "Servo 90 deg", "Red LED", "SLOT OPENED - AWAIT CONFIRM");
    doseDispensed = true;
  }

  // 2. IR Proximity Detection
  if (doseDispensed && !handDetected && digitalRead(PIN_IR) == LOW) {
    handDetected = true;
    digitalWrite(PIN_RED, LOW);
    digitalWrite(PIN_YELLOW, HIGH);
    noTone(PIN_BUZZER);
    lcd.setCursor(0, 1);
    lcd.print("CONFIRM IN APP  ");
    postTelemetry("Sensor Interaction Detected", "IR Proximity Triggered", "Yellow LED", "IR HAND DETECTED - CONFIRM APP");
  }
  delay(500);
}
