/*
 * config.js — the only file most people need to edit.
 * 改这里就能换成你自己的目标。
 */

// Where the data lives (paths are relative to index.html).
window.DASH_SOURCES = {
  daily: 'data/daily.csv',
  meals: 'data/meals.csv',
  // optional: check-ins written by hand or by an assistant (date,item,value,note)
  checkins: 'data/checkins.csv'
};
// sources that may be missing without showing an error
window.DASH_OPTIONAL = ['checkins'];

// Daily targets. 每日目标：
//   kcalLo / kcalHi  热量目标区间（千卡）
//   protein          蛋白质下限（克）
//   fat / carb       脂肪、碳水上限（克）
//   sleep            睡眠目标（小时）
//   bed / wake       理想入睡、起床时间（小时，23.5 = 23:30，7 = 07:00）
//   dig（可选）       挖宝藏门槛：全天热量不超过它就埋一件宝物。不写时默认 kcalHi + 100，
//                    比“控卡成功”宽一点；想自己定就加上，例如 dig: 2100
window.PX_T = { kcalLo: 1800, kcalHi: 2000, protein: 90, fat: 60, carb: 250, sleep: 7, bed: 23.5, wake: 7 };

// Meal names and colours. 餐次名称和颜色（CSV 的 meal 列用左边的英文键）。
window.PX_MEAL = { breakfast: '早餐', lunch: '午餐', dinner: '晚餐', snack: '加餐' };
window.PX_MC = { breakfast: '#ffa300', lunch: '#ff004d', dinner: '#83769c', snack: '#008751' };
window.PX_ORDER = ['breakfast', 'lunch', 'dinner', 'snack'];
