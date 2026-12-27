# Older changes
## 3.1.7 (2021-01-13)
* (Apollon77) prevent warnings with js-controller 3.2
* (Apollon77) update js-controller dependency to at least require js-controller 2.0.0

## 3.1.6 (2020-11-15)
* (Apollon77) update OpenSML lib to support Holley DTZ541 wrongly implemented CRC Algorithm

## 3.1.5 (2020-09-21)
* (Apollon77) update dependencies to prevent some crash cases and optimize tcp mode

## 3.1.3 (2020-07-20)
* (Apollon77) update dependencies to prevent some crash cases

## 3.1.2 (2020-04-12)
* (Apollon77) catch errors when no memory is available anymore and stop processing

## 3.1.1 (2020-03-11)
* (Apollon77) fix admin when switching to TCPTransport
* (Apollon77) bugfixes and optimizations

## 3.1.0 (2020-03-08)
* (Apollon77) bugfixes and optimizations
* (Apollon77) experimental TCP support, please give feedback

## 3.0.10 (2020-02-05)
* (Apollon77) make sure HTTP based smartmeters are also polled frequently when responses are invalid
* (Apollon77) other optimizations
* (Apollon77) Switch Sentry to iobroker own instance hosted in germany

## 3.0.8 (2019-12-20)
* (Apollon77) errors prevented when stopping to process data

## 3.0.7 (2019-12-18)
* (Apollon77) errors prevented when stopping to process data

## 3.0.6 (2019-12-07)
* (Apollon77) serial port configuration further optimized
* (Apollon77) update smartmeter-obis lib to fix some edge case errors and serial close handling

## 3.0.3 (2019-11-30)
* (Apollon77) serial port configuration further optimized

## 3.0.2 (2019-11-29)
* (Apollon77) Fix use of "/dev/serial/by-id" paths on linux if available

## 3.0.1 (2019-11-27)
* (Apollon77) BREAKING CHANGE: Supports nodejs 8.x+ only, up to 12.x
* (Apollon77) support compact mode
* (Apollon77) update to latest library versions to fix problems and add special handling for some smart meters with broken firmware
* (Apollon77) Use "/dev/serial/by-id" paths on linux if available; add port selection to Admin
* (Apollon77) Add Sentry for error reporting

## 2.0.0 (2019-03-22)
* (Apollon77) BREAKING CHANGE: State names changed because * no longer supported. Is replaced by __ now because of possible collisions in state names with only one _

## 1.2.2 (2018-11-11)
* Update smartmeter library, fix HTTP-JSON-Transport

## 1.2.1 (2018-06-23)
* BREAKING CHANGE: State names changed because * no longer supported. Is replaced by _

## 1.1.3 (2018-04-13)
* Fix Admin

## 1.1.2 (26.03.2018)
* Add better support for devices with more then 16 values (OpenSML Library upgrade)

## 1.1.0 (31.01.2018)
* Allow multiple queries for D0 and Serial-Bidirectional communication
* a lot of bugfixing and Optimizations
* Switch to SerialPort 6.0.4 to hopefully get more stable (less/no SIGSEGV/SIGABRT ...)

## 1.0.0 (25.08.2017)
* Update smartmeter library and fix some timing issues

## 0.5.12 (23.07.2017)
* update SML library

## 0.5.11 (21.06.2017)
* optimize D0 handling and add support for Dutch smartmeter using DSRM protocol.

## 0.5.8 (06.04.2017)
* optimize Serial handling on Windows (because pause and resume are not supported there)

## 0.5.6 (02.04.2017)
* update library

## 0.5.5 (19.03.2017)
* improved baudrate-changeover logic for D0 protocol (now hopefully finally)
* enhanced D0 protocol support for multiple values

## 0.5.0 (26.02.2017)
* maintenance update

## 0.4.2 (27.02.2017)
* one last try to fix the crashes SIGABRT/SIGSEGV

## 0.4.1 (24.02.2017)
* Fix potential hanging communication with D0 Serial

## 0.4.0 (23.02.2017)
* Optimize for D0 Message handling and baudrate changeovers

## 0.3.2 (22.02.2017)
* Optimize D0 protocol handling for mode E

## 0.3.1 (12.02.2017)
* Finalize Adapter config and added some informations

## 0.3.0 (11.02.2017)
* We now should be quiet stable

## 0.1.1
* Update smartmeter-obis library to 0.2.5 to add Serial Timeout for Request/Response protocol

## 0.1.0
* Initial version for public testing

## 0.0.1
* Initial version for internal testing
