#!/bin/bash
# Бот как служба на Ubuntu, от root. Повторный запуск обновляет.
set -e
[ "$(id -u)" = 0 ] || { echo "Запусти от root"; exit 1; }
D=/opt/dedova-bot; mkdir -p $D
curl -fsSL https://raw.githubusercontent.com/Filipppotor/dedova-plantaciya/main/bot/bot.py -o $D/bot.py
if [ ! -s $D/env ]; then
  read -rsp "Вставь токен @dedova_plantaciya_bot (его не будет видно) и нажми Enter: " T </dev/tty; echo
  ( umask 077; printf 'BOT_TOKEN=%s\n' "$T" > $D/env )
fi
cat > /etc/systemd/system/dedova-bot.service <<S
[Unit]
After=network-online.target
[Service]
EnvironmentFile=$D/env
ExecStart=/usr/bin/python3 $D/bot.py
DynamicUser=yes
Restart=always
RestartSec=5
[Install]
WantedBy=multi-user.target
S
systemctl daemon-reload; systemctl enable dedova-bot >/dev/null 2>&1; systemctl restart dedova-bot; sleep 4
if systemctl is-active -q dedova-bot && journalctl -u dedova-bot -n 5 --no-pager | grep -q "Бот запущен"; then echo "Готово: напиши боту /start"
else journalctl -u dedova-bot -n 5 --no-pager; rm -f $D/env; echo "Не вышло. Запусти ещё раз и проверь токен."; fi
