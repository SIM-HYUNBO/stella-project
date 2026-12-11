import {
  Banknote, Bell, BellOff, Bird, Bot, Brush, CircleCheck, CircleX, CloudRain, Clover,
  Coffee, Crown, EyeOff, Flame, Flower2, Gamepad2, Gem, Glasses, Handshake, Heart,
  HeartHandshake, Image, Info, KeyRound, Leaf, LibraryBig, Lock, MessageCircle, Moon, Music,
  Music2, PawPrint, PenLine, Phone, Rainbow, Rocket, Search, Settings, Shield,
  Sparkles, Speech, Sprout, Star, Sun, Sunrise, Sunset, Target, Tent, UserRound,
  Users, Volume2, Zap, Ban, RefreshCw, Wifi, Wrench,
} from "lucide-react";

const icons = {
  "💸": Banknote, "🔔": Bell, "🔕": BellOff, "🐥": Bird, "🦉": Bird, "🤖": Bot,
  "🧹": Brush, "✅": CircleCheck, "❌": CircleX, "🌧": CloudRain, "🍀": Clover,
  "🥱": Coffee, "👑": Crown, "🙈": EyeOff, "🔥": Flame, "🌼": Flower2,
  "🐍": Gamepad2, "💎": Gem, "😎": Glasses, "🤝": Handshake, "💙": Heart,
  "🤍": Heart, "🧡": Heart, "💕": HeartHandshake, "🖼": Image, "ℹ": Info, "🔑": KeyRound,
  "🌿": Leaf, "📚": LibraryBig, "🔒": Lock, "💬": MessageCircle, "🌙": Moon,
  "😴": Moon, "🎷": Music, "🎵": Music2, "🐩": PawPrint, "✍": PenLine,
  "📞": Phone, "🌈": Rainbow, "🚀": Rocket, "🕵": Search, "⚙": Settings,
  "🛡": Shield, "✦": Sparkles, "✨": Sparkles, "🎉": Sparkles, "🗣": Speech,
  "🌱": Sprout, "🌟": Star, "☀": Sun, "🌅": Sunrise, "🌆": Sunset,
  "🎯": Target, "🎪": Tent, "👤": UserRound, "👥": Users, "🔊": Volume2,
  "⚡": Zap, "🚫": Ban, "🔄": RefreshCw, "📶": Wifi, "🔧": Wrench,
};
const iconByGlyph = new Map(Object.entries(icons));
const glyphPattern = new RegExp(`(${Object.keys(icons).map(glyph => glyph + "\uFE0F?").join("|")})`);

// Only use this for interface copy controlled by the app.
export default function InterfaceText({ text }: { text: string }) {
  return text.split(glyphPattern).map((part, index) => {
    const Icon = iconByGlyph.get(part.replace(/\uFE0F/g, ""));
    return Icon ? <Icon key={index} aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /> : part;
  });
}
