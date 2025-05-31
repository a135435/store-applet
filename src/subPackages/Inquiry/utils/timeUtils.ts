/** 
* 时间处理
*/
export const formatTime = (minutes: number) => {
 if (!minutes || minutes <= 0) return '0分钟';
 
 const hours = Math.floor(minutes / 60);
 const remainingMinutes = minutes % 60;
 
 if (minutes <= 60) {
   return `${minutes}分钟`;
 }
 
 if (minutes < 72 * 60) { // 72 hours
   return remainingMinutes ? `${hours}小时${remainingMinutes}分钟` : `${hours}小时`;
 }
 
 const days = Math.floor(hours / 24);
 const remainingHours = hours % 24;
 
 const parts = [`${days}天`];
 if (remainingHours) parts.push(`${remainingHours}小时`);
 if (remainingMinutes) parts.push(`${remainingMinutes}分钟`);
 
 return parts.join('');
}