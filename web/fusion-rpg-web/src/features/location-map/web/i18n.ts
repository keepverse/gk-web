export const LOCALES = {
  en: {
    "location.title.town": "Town",
    "location.title.dungeon": "Cave / Map",
    "location.title.interior": "Interior",
    "location.hud.hour": "Hour",
    "location.hud.party": "Party",
    "location.hud.loading": "Loading location…",
    "location.hud.offline": "Location unavailable",
    "location.hud.pack": "Pack",
    "location.hud.flat": "flat colors",
    "location.hud.interactive": "Turn in progress — movement locked",
    "location.hud.walkHint": "Click a glowing spot or a walkable cell.",
    "location.hud.spotHint": "Click a building or the square to walk there.",
    "location.hud.interiorReadOnly": "Interior preview (read-only).",
    "location.action.leaveTown": "Leave town",
    "location.action.leaveDungeon": "Leave by the way out",
    "location.action.goInside": "Go inside",
    "location.action.goOutside": "Back outside",
    "location.action.retry": "Retry",
    "location.action.pack": "Pack",
    "location.error.read": "Could not read the location.",
    "location.error.invalid": "The location data is invalid.",
    "location.error.transport": "Connection failed. Your view is unchanged.",
    "location.error.not_open": "No location is open.",
    "location.busy": "Wait for the current turn to finish.",
    "location.bad_command": "That action is not available here.",
    "location.refused": "The owner refused that action.",
    "location.refused.stale": "The location changed. Click again.",
    "location.refused.notAtExit": "Leave only from the way out.",
    "location.refused.alreadyThere": "The party is already there.",
    "location.exit.wayOut": "Way out",
    "location.exit.leaveTown": "Way back to the overworld",
    "location.exit.door": "Door",
    "location.footnote": "Read-only interior preview" 
  },
  vi: {
    "location.title.town": "Thành",
    "location.title.dungeon": "Hang / Bản đồ",
    "location.title.interior": "Nội thất",
    "location.hud.hour": "Giờ",
    "location.hud.party": "Đoàn",
    "location.hud.loading": "Đang tải địa điểm…",
    "location.hud.offline": "Không mở được địa điểm",
    "location.hud.pack": "Gói hình",
    "location.hud.flat": "màu phẳng",
    "location.hud.interactive": "Lượt đang chạy — tạm khóa di chuyển",
    "location.hud.walkHint": "Chọn điểm sáng hoặc ô đi được.",
    "location.hud.spotHint": "Chọn nhà hoặc quảng trường để đi tới.",
    "location.hud.interiorReadOnly": "Xem nội thất (chỉ đọc).",
    "location.action.leaveTown": "Rời thành",
    "location.action.leaveDungeon": "Rời theo lối ra",
    "location.action.goInside": "Vào trong",
    "location.action.goOutside": "Quay ra ngoài",
    "location.action.retry": "Thử lại",
    "location.error.read": "Không đọc được địa điểm.",
    "location.error.invalid": "Dữ liệu địa điểm không hợp lệ.",
    "location.error.transport": "Mất kết nối. Bản đồ giữ nguyên.",
    "location.error.not_open": "Chưa mở địa điểm.",
    "location.busy": "Đợi lượt hiện tại xử lý xong.",
    "location.bad_command": "Hành động này không có ở đây.",
    "location.refused": "Chủ ghi từ chối hành động.",
    "location.refused.stale": "Địa điểm đã đổi. Bấm lại.",
    "location.refused.notAtExit": "Chỉ rời được từ lối ra.",
    "location.refused.alreadyThere": "Đoàn đã đứng ở đó.",
    "location.exit.wayOut": "Lối ra",
    "location.exit.leaveTown": "Đường về bản đồ vùng",
    "location.exit.door": "Cửa",
    "location.footnote": "Xem nội thất chỉ đọc"
  }
} as const;

export type LocaleKey = keyof (typeof LOCALES)["en"];

export function createTranslator(lang: string | null | undefined) {
  const code = lang === "vi" ? "vi" : "en";
  return (key: string): string => {
    const table = LOCALES[code] as Record<string, string>;
    const fallback = LOCALES.en as Record<string, string>;
    return table[key] ?? fallback[key] ?? key;
  };
}
