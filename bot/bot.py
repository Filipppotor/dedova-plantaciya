#!/usr/bin/env python3
"""Бот игры «Дедова плантация»: приветствие, кнопки, карточки для пересылки. Нужен только Python 3.8+.
BOT_TOKEN берётся из окружения, в код его не вписывать."""
import json, os, re, sys, time, urllib.error, urllib.request

TOKEN = os.environ.get("BOT_TOKEN", "").strip()
SITE = "https://filipppotor.github.io/dedova-plantaciya/"
PIC = SITE + "bot/welcome.jpg"
CODE = r"[A-HJKMNP-Z2-9]{8}"

HELLO = ("<b>Здорово, {name}!</b>\n\n"
         "У деда созрели кусты, а участковый уже едет. Коси, вози в сарай, поливай и вовремя прячь всё под помидоры.\n\n"
         "Одному скучно? Открой калитку и зови друзей: придут и помогут.")
GUEST = "<b>{name}, тебя зовут на огород!</b>\n\nДруг открыл калитку <code>{code}</code>. Заходи помогать: за каждое дело капает монета."
HELP = ("<b>Как играть</b>\n\n"
        "<b>Сначала инструмент, потом дело.</b> Нажми на серп, потом на кусты со звездой. Снопы собери тачкой и нажми на сарай.\n"
        "<b>Капля</b> над кустом: возьми лейку.\n"
        "<b>Новая грядка</b>: лопата, семена, лейка.\n"
        "<b>Сирена</b>: жми «Помидоры!», пока участковый не вошёл.\n\n"
        "<b>С другом:</b> в меню игры нажми «Играть с другом» и отправь ему приглашение. Пока друг у тебя, не закрывай игру.\n\n"
        "На телефоне играй боком.")
CARD = "<b>Дедова плантация</b>\nКусты созрели, участковый уже едет. Заходи!"
CARD2 = "<b>Приходи на мой огород!</b>\nПоможешь деду косить и поливать. Код калитки: <code>{code}</code>"
ME = ""


def call(method, wait=25, **f):
    r = urllib.request.Request(f"https://api.telegram.org/bot{TOKEN}/{method}", json.dumps(f).encode(), {"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(r, timeout=wait) as a: return json.load(a)
    except urllib.error.HTTPError as e:
        try: d = json.loads(e.read())
        except ValueError: d = {}
        print(method, d.get("description", e.code), flush=True); return d


def esc(s): return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
def app(code=""): return f"https://t.me/{ME}/play" + (f"?startapp={code}" if code else "")


def menu(code=""):
    if code: return {"inline_keyboard": [[{"text": "Зайти помочь", "web_app": {"url": SITE + "?k=" + code}}], [{"text": "Играть у себя", "web_app": {"url": SITE}}]]}
    return {"inline_keyboard": [[{"text": "▶️ Играть", "web_app": {"url": SITE}}],
                                [{"text": "Играть с другом", "web_app": {"url": SITE + "?friend=1"}}, {"text": "Отправить другу", "switch_inline_query_chosen_chat": {"query": "", "allow_user_chats": True, "allow_group_chats": True, "allow_channel_chats": True}}],
                                [{"text": "Как играть", "callback_data": "help"}]]}


def hello(chat, name, code=""):
    text = (GUEST if code else HELLO).format(name=esc(name[:40] or "друг"), code=code)
    if not call("sendPhoto", chat_id=chat, photo=PIC, caption=text, parse_mode="HTML", reply_markup=menu(code)).get("ok"):
        call("sendMessage", chat_id=chat, text=text, parse_mode="HTML", reply_markup=menu(code))


def card(q):
    """Карточка с картинкой и кнопкой: её можно отправить в любой чат и переслать дальше."""
    m = re.search(rf"\b{CODE}\b", q["query"].upper().replace(" ", "")); code = m.group() if m else ""
    kb = {"inline_keyboard": [[{"text": "Зайти помочь" if code else "▶️ Играть", "url": app(code)}]] + ([] if code else [[{"text": "Открыть бота", "url": "https://t.me/" + ME}]])}
    r = {"type": "photo", "id": "c" + code, "photo_url": PIC, "thumbnail_url": SITE + "bot/welcome_640x360.jpg", "photo_width": 1280, "photo_height": 720,
         "title": "Дедова плантация", "caption": CARD2.format(code=code) if code else CARD, "parse_mode": "HTML", "reply_markup": kb}
    call("answerInlineQuery", inline_query_id=q["id"], results=[r], cache_time=60)


def on(u):
    if "inline_query" in u: return card(u["inline_query"])
    q = u.get("callback_query")
    if q:
        call("answerCallbackQuery", callback_query_id=q["id"])
        if q.get("message") and q.get("data") == "help": call("sendMessage", chat_id=q["message"]["chat"]["id"], text=HELP, parse_mode="HTML", reply_markup={"inline_keyboard": [[{"text": "▶️ Играть", "web_app": {"url": SITE}}]]})
        return
    m = u.get("message")
    if not m or m["chat"]["type"] != "private" or m.get("via_bot"): return
    t = m.get("text", "")
    if t.startswith("/help"): return call("sendMessage", chat_id=m["chat"]["id"], text=HELP, parse_mode="HTML")
    c = re.fullmatch(rf"(?:/start\s+)?({CODE})", t.strip().upper().replace("/START", "/start"))
    hello(m["chat"]["id"], m.get("from", {}).get("first_name", ""), c.group(1) if c else "")


def main():
    global ME
    if not TOKEN: sys.exit("Нет BOT_TOKEN")
    me = call("getMe")
    if not me.get("ok"): sys.exit("Telegram не принял токен")
    ME = me["result"]["username"]
    if ME.lower() != "dedova_plantaciya_bot": sys.exit(f"Это токен другого бота: @{ME}")
    if not me["result"].get("supports_inline_queries"): print("Включи inline-режим в BotFather: /setinline", flush=True)
    call("setMyCommands", commands=[{"command": "start", "description": "Меню"}, {"command": "help", "description": "Как играть"}])
    call("deleteWebhook"); print("Бот запущен: @" + ME, flush=True); off = 0
    while True:
        try:
            r = call("getUpdates", 70, timeout=50, offset=off, allowed_updates=["message", "callback_query", "inline_query"])
            if not r.get("ok"): time.sleep(5)
            for u in r.get("result", []):
                off = u["update_id"] + 1
                try: on(u)
                except Exception as e: print("ошибка:", type(e).__name__, flush=True)
        except Exception as e: print("сеть:", type(e).__name__, flush=True); time.sleep(5)


if __name__ == "__main__": main()
