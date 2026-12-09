/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/**
 * Conjunto curado de emojis (offline, sem dependências externas).
 *
 * Desenvolvido por: Bypass-dev
 */

export interface EmojiCategory {
  id: string
  label: string
  icon: string
  emojis: string[]
}

const s = (str: string): string[] => str.trim().split(/\s+/)

export const EMOJI_CATEGORIES: EmojiCategory[] = [
  {
    id: 'smileys',
    label: 'Rostos',
    icon: '😀',
    emojis: s(`
      😀 😃 😄 😁 😆 😅 🤣 😂 🙂 🙃 😉 😊 😇 🥰 😍 🤩 😘 😗 😚 😙 🥲 😋 😛 😜 🤪 😝 🤑 🤗 🤭 🤫 🤔
      🤐 🤨 😐 😑 😶 😏 😒 🙄 😬 😮‍💨 🤥 😌 😔 😪 🤤 😴 😷 🤒 🤕 🤢 🤮 🥵 🥶 🥴 😵 🤯 🤠 🥳 🥸 😎 🤓
      🧐 😕 😟 🙁 😮 😯 😲 😳 🥺 🥹 😦 😧 😨 😰 😥 😢 😭 😱 😖 😣 😞 😓 😩 😫 🥱 😤 😡 😠 🤬 😈 👿
      💀 ☠️ 💩 🤡 👹 👺 👻 👽 👾 🤖 😺 😸 😹 😻 😼 😽 🙀 😿 😾
    `)
  },
  {
    id: 'gestures',
    label: 'Gestos',
    icon: '👍',
    emojis: s(`
      👋 🤚 🖐️ ✋ 🖖 👌 🤌 🤏 ✌️ 🤞 🫰 🤟 🤘 🤙 👈 👉 👆 🖕 👇 ☝️ 🫵 👍 👎 ✊ 👊 🤛 🤜 👏 🙌 🫶 👐
      🤲 🤝 🙏 ✍️ 💅 🤳 💪 🦾 🧠 👀 👁️ 👅 👄 🫦 👶 🧒 👦 👧 🧑 👱 👨 🧔 👩 🧓 👴 👵 🙋 🙅 🙆 💁 🙇
      🤦 🤷 🧑‍💻 👨‍💻 👩‍💻 🧑‍🎨 🧑‍🚀 🦸 🦹 🧙 🧚 🧛 🧜 🧝 💃 🕺 👯 🏃 🚶
    `)
  },
  {
    id: 'hearts',
    label: 'Símbolos',
    icon: '❤️',
    emojis: s(`
      ❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 ❤️‍🔥 ❤️‍🩹 ❣️ 💕 💞 💓 💗 💖 💘 💝 💟 ✨ ⭐ 🌟 💫 ⚡ 🔥 💥 💯 ✅ ☑️
      ✔️ ❌ ❎ ➕ ➖ ➗ ✖️ ❓ ❔ ❗ ❕ ‼️ ⁉️ ⚠️ 🚫 ⛔ 📛 🔞 ♻️ 🔰 💠 🔷 🔶 🔹 🔸 🔺 🔻 🔴 🟠 🟡 🟢 🔵
      🟣 ⚫ ⚪ 🟤 🟥 🟧 🟨 🟩 🟦 🟪 ⬛ ⬜ 🆕 🆓 🆒 🆗 🆙 🔝 🔜 🔛 🔚 🔙 ▶️ ⏸️ ⏹️ ⏺️ ⏭️ ⏮️ ⏩ ⏪ 🔀
      🔁 🔂 #️⃣ *️⃣ 0️⃣ 1️⃣ 2️⃣ 3️⃣ 4️⃣ 5️⃣ 6️⃣ 7️⃣ 8️⃣ 9️⃣ 🔟 💲 💱 ©️ ®️ ™️ 〰️ ➰ ➿ 📢 📣 🔔 🔕
    `)
  },
  {
    id: 'objects',
    label: 'Objetos',
    icon: '📌',
    emojis: s(`
      📌 📍 📎 🖇️ 📏 📐 ✂️ 🗂️ 📁 📂 🗃️ 📅 📆 🗓️ 📇 📈 📉 📊 📋 📝 ✏️ 🖊️ 🖋️ 🖌️ 🖍️ 🔍 🔎 🔒 🔓
      🔐 🔑 🗝️ 🔨 🛠️ ⚙️ 🧰 🧲 💡 🔦 🕯️ 💰 💵 💴 💶 💷 💸 💳 🪙 💎 ⚖️ 📦 📫 📬 📭 📮 ✉️ 📧 📨 📩
      📤 📥 📱 📲 💻 🖥️ ⌨️ 🖱️ 💾 💿 📀 🎥 📷 📸 📹 📺 📻 🎙️ 🎚️ 🎛️ 🧭 ⏰ ⏱️ ⏲️ ⌛ ⏳ 📡 🔋 🔌 🎁 🎀
      🎈 🎉 🎊 🏆 🥇 🥈 🥉 🏅 🎖️ 🎯 🎮 🕹️ 🎲 🧩 🎨 🎬 🎤 🎧 🎼 🎵 🎶 🎹 🥁 🎸 🎺 🎷 📚 📖 🔖 🏷️ 🧾
    `)
  },
  {
    id: 'nature',
    label: 'Natureza',
    icon: '🌿',
    emojis: s(`
      🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🙈 🙉 🙊 🐔 🐧 🐦 🐤 🦆 🦅 🦉 🦇 🐺 🐗 🐴 🦄 🐝
      🐛 🦋 🐌 🐞 🐜 🐢 🐍 🦎 🐙 🦑 🦀 🐠 🐟 🐬 🐳 🐋 🦈 🐊 🐅 🐆 🦓 🦍 🐘 🦒 🐪 🐄 🐎 🐖 🐑 🐐 🦌
      🐕 🐈 🐓 🦃 🦚 🦜 🕊️ 🐇 🌵 🎄 🌲 🌳 🌴 🌱 🌿 ☘️ 🍀 🎍 🍃 🍂 🍁 🍄 🌾 💐 🌷 🌹 🥀 🌺 🌸 🌼 🌻
      🌞 🌝 🌛 🌜 🌚 🌕 🌙 🌎 🌍 🌏 🪐 ☀️ 🌤️ ⛅ 🌥️ ☁️ 🌦️ 🌧️ ⛈️ 🌩️ 🌨️ ❄️ ☃️ ⛄ 🌬️ 💨 🌪️ 🌈 ☔ 💧 🌊
    `)
  },
  {
    id: 'food',
    label: 'Comida',
    icon: '🍕',
    emojis: s(`
      🍏 🍎 🍐 🍊 🍋 🍌 🍉 🍇 🍓 🫐 🍈 🍒 🍑 🥭 🍍 🥥 🥝 🍅 🥑 🍆 🥔 🥕 🌽 🌶️ 🥒 🥬 🥦 🧄 🧅 🍄 🥜
      🍞 🥐 🥖 🥨 🥯 🥞 🧇 🧀 🍖 🍗 🥩 🥓 🍔 🍟 🍕 🌭 🥪 🌮 🌯 🥗 🍝 🍜 🍲 🍛 🍣 🍱 🥟 🍤 🍙 🍚 🍘
      🍥 🥮 🍢 🍡 🍧 🍨 🍦 🥧 🧁 🍰 🎂 🍮 🍭 🍬 🍫 🍿 🍩 🍪 🌰 🥛 ☕ 🍵 🧃 🥤 🧋 🍶 🍺 🍻 🥂 🍷 🥃 🍸 🍹 🧉 🍾
    `)
  },
  {
    id: 'travel',
    label: 'Lugares',
    icon: '🚀',
    emojis: s(`
      🚗 🚕 🚙 🚌 🚎 🏎️ 🚓 🚑 🚒 🚐 🛻 🚚 🚛 🚜 🛵 🏍️ 🚲 🛴 🚨 🚔 🚍 🚘 🚖 🚡 🚠 🚟 🚃 🚋 🚞 🚝 🚄
      🚅 🚈 🚂 🚆 🚇 🚊 🚉 ✈️ 🛫 🛬 🛩️ 💺 🛰️ 🚀 🛸 🚁 🛶 ⛵ 🚤 🛥️ 🛳️ ⛴️ 🚢 ⚓ ⛽ 🚧 🚦 🚥 🗺️ 🗿 🗽
      🗼 🏰 🏯 🏟️ 🎡 🎢 🎠 ⛲ ⛱️ 🏖️ 🏝️ 🏜️ 🌋 ⛰️ 🏔️ 🗻 🏕️ ⛺ 🏠 🏡 🏘️ 🏚️ 🏗️ 🏭 🏢 🏬 🏣 🏤 🏥 🏦 🏨
      🏪 🏫 🏩 💒 🏛️ ⛪ 🕌 🕍 🛕 🕋 ⛩️ 🌅 🌄 🌠 🎇 🎆 🌇 🌆 🏙️ 🌃 🌌 🌉 🌁
    `)
  },
  {
    id: 'flags',
    label: 'Bandeiras',
    icon: '🏁',
    emojis: s(`
      🏁 🚩 🎌 🏴 🏳️ 🏳️‍🌈 🏴‍☠️ 🇧🇷 🇵🇹 🇺🇸 🇬🇧 🇪🇸 🇫🇷 🇩🇪 🇮🇹 🇯🇵 🇰🇷 🇨🇳 🇮🇳 🇷🇺 🇦🇷 🇨🇱 🇨🇴 🇲🇽 🇵🇪 🇺🇾 🇵🇾
      🇧🇴 🇻🇪 🇪🇨 🇨🇦 🇦🇺 🇳🇿 🇿🇦 🇦🇴 🇲🇿 🇨🇻 🇳🇱 🇧🇪 🇨🇭 🇦🇹 🇸🇪 🇳🇴 🇩🇰 🇫🇮 🇮🇪 🇵🇱 🇺🇦 🇹🇷 🇮🇱 🇦🇪 🇸🇦 🇪🇬
    `)
  }
]

const RECENT_KEY = 'calendarpos.recentEmojis'

export function getRecentEmojis(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]')
    return Array.isArray(raw) ? raw.filter((x) => typeof x === 'string').slice(0, 32) : []
  } catch {
    return []
  }
}

export function pushRecentEmoji(e: string): void {
  const list = [e, ...getRecentEmojis().filter((x) => x !== e)].slice(0, 32)
  localStorage.setItem(RECENT_KEY, JSON.stringify(list))
}
