# Wiring and setup

## Sensor to Raspberry Pi

Hold the TSOP38238 with its domed side facing you and its legs down. From left to right the legs are **OUT, GND, VS**.

| Sensor leg | Raspberry Pi Zero 2 W |
|---|---|
| OUT | Physical pin 5 (GPIO3) |
| GND | Any ground pin, such as pin 6 |
| VS | 3.3 V, pin 1 or pin 17 |

> [!WARNING]
> Power the sensor from 3.3 V, never 5 V. Its output is pulled up to its own supply, so 5 V would reach the GPIO pin and can damage the Pi.

**Using other pins.** Edit `/opt/blaster/blaster.env` on the Pi, then run `sudo systemctl restart blaster-receiver`.

- `BLASTER_SIGNAL_PIN` is the GPIO number of the OUT wire, not the physical pin number.
- `BLASTER_POWER_PIN` is only for a sensor whose VS wire is on a GPIO pin instead of 3.3 V. The receiver then switches that pin on.

**About GPIO3.** It doubles as the I2C clock, so leave I2C turned off. It also wakes the Pi from shutdown, so a shot can turn a halted Pi back on.

## Pi over the USB cable

You need Raspberry Pi OS Trixie.

1. On the Pi, with a keyboard and screen or over SSH, name it and turn on USB networking:

   ```bash
   sudo apt install rpi-usb-gadget
   sudo hostnamectl set-hostname blaster
   sudo rpi-usb-gadget on
   sudo reboot
   ```

2. Connect the laptop to the Pi's **USB** port, the one nearer the middle of the board, not the one marked PWR. Use a cable that carries data.
3. On Windows, install `rpi-usb-gadget-driver-setup.exe` from the [rpi-usb-gadget releases](https://github.com/raspberrypi/rpi-usb-gadget/releases). Device Manager should then list "Raspberry Pi USB Remote NDIS Network Device".
4. Check the link with `ping blaster.local`. If the name is not found, use `10.12.194.1` in place of `blaster.local` from here on.

## Installing the receiver

From this repo's folder on the laptop, using your own Pi user name:

```bash
scp -r receiver pi@blaster.local:
ssh pi@blaster.local
bash receiver/install.sh
```

It now starts whenever the Pi does.

If the game does not find the Pi by name, start it with the address:

```bat
play.bat --pi 10.12.194.1
```

## Checking the receiver

On the Pi, `journalctl -fu blaster-receiver` prints a line for every hit. From the laptop, `http://blaster.local:8765/health` shows the hit count and the pins in use.

If one trigger pull counts twice, raise `BLASTER_MIN_GAP_MS`.

If nothing registers, turn the gun's trimpot slowly while firing. It sets the 38 kHz flicker the sensor listens for.
