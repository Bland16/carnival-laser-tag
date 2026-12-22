#!/usr/bin/env bash
# Installs the receiver on the Pi and starts it at every boot.
# Run as your normal user: bash install.sh
set -euo pipefail
cd "$(dirname "$0")"

if [ "$(id -u)" -eq 0 ]; then
  echo "Run this as your normal user, without sudo." >&2
  exit 1
fi

if ! /usr/bin/python3 -c "import gpiozero" 2>/dev/null; then
  sudo apt-get update
  sudo apt-get install -y python3-gpiozero
fi

sudo mkdir -p /opt/blaster
sudo cp blaster_receiver.py /opt/blaster/
# Keep existing settings when updating.
[ -f /opt/blaster/blaster.env ] || sudo cp blaster.env /opt/blaster/

sed "s/^User=.*/User=$(id -un)/" blaster-receiver.service |
  sudo tee /etc/systemd/system/blaster-receiver.service >/dev/null
sudo systemctl daemon-reload
sudo systemctl enable blaster-receiver
sudo systemctl restart blaster-receiver

echo "Receiver installed. Watch it with: journalctl -fu blaster-receiver"
if [ "$(hostname)" != "blaster" ]; then
  echo "The game looks for blaster.local. To use that name, run:"
  echo "  sudo hostnamectl set-hostname blaster && sudo reboot"
fi
