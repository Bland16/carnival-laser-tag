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

sudo mkdir -p /opt/tincan
sudo cp tincan_receiver.py /opt/tincan/
# Keep existing settings when updating.
[ -f /opt/tincan/tincan.env ] || sudo cp tincan.env /opt/tincan/

sed "s/^User=.*/User=$(id -un)/" tincan-receiver.service |
  sudo tee /etc/systemd/system/tincan-receiver.service >/dev/null
sudo systemctl daemon-reload
sudo systemctl enable tincan-receiver
sudo systemctl restart tincan-receiver

echo "Receiver installed. Watch it with: journalctl -fu tincan-receiver"
if [ "$(hostname)" != "tincan" ]; then
  echo "The game looks for tincan.local. To use that name, run:"
  echo "  sudo hostnamectl set-hostname tincan && sudo reboot"
fi
