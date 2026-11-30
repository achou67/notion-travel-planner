import { defaultPackingList } from "./checklist.js";

const start = new Date();
start.setUTCDate(start.getUTCDate() + 14);
const date = offset => new Date(start.getTime() + offset * 86400000).toISOString().slice(0, 10);

export const demoTrip = {
  id: "demo-coast", title: "海岸週末｜示範旅程", place: "虛構海岸小鎮", start: date(0), end: date(1), zone: "UTC",
  expenseUrl: "https://www.splitwise.com/",
  albumUrl: "https://commons.wikimedia.org/wiki/Category:Monterey,_California",
  packing: defaultPackingList(),
  shopping: [{ id: "demo-reusable-bottle", title: "補充飲水", done: false }],
  pending: [{ id: "demo-check-weather", title: "確認步道天氣", done: false }],
  events: [
    { id: "demo-station", title: "抵達海岸車站", date: date(0), time: "10:00", category: "交通", state: "已確認",
      note: "在車站出口集合，再步行前往遊客中心。", url: "https://www.google.com/maps/search/?api=1&query=36.6002,-121.8947" },
    { id: "demo-lunch", title: "港邊午餐", date: date(0), time: "12:30", category: "餐飲", state: "未預定",
      note: "出發前確認營業時間與座位。", url: "https://www.google.com/maps/search/?api=1&query=36.6069,-121.8924" },
    { id: "demo-walk", title: "海岸步道散步", date: date(1), time: "09:30", category: "景點", state: "規劃中",
      note: "預留九十分鐘，攜帶飲水。", url: "https://www.google.com/maps/search/?api=1&query=36.6214,-121.9057" }
  ]
};

export const demoTrips = [
  demoTrip,
  {
    id: "demo-city", title: "城市散策", place: "虛構河岸城", start: date(21), end: date(22), zone: "UTC",
    events: [{ id: "demo-city-market", title: "河岸市集", date: date(21), time: "11:00", category: "景點", state: "規劃中",
      note: "午餐前逛市集。", url: "" }]
  },
  {
    id: "demo-mountain", title: "山間小旅行", place: "虛構山麓村", start: date(42), end: date(43), zone: "UTC",
    events: [{ id: "demo-mountain-rail", title: "山麓車站集合", date: date(42), time: "09:00", category: "交通", state: "已確認",
      note: "集合後搭接駁車到步道口。", url: "" }]
  }
];

export function isDemoTripId(id) {
  return demoTrips.some(trip => trip.id === id);
}
