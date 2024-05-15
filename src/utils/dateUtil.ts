/**
 * 时间戳转化日期
 * @param time 时间戳 
 * @param perch 占位
 */
export function timeTransform(time:string,perch:string = '-'){
    const date = new Date(time);
    const year = date.getFullYear();
    let month = date.getMonth() + 1
    let day = date.getDate();
    if (month < 10) month = '0' + month;
    if (day < 10) day = '0' + day;
    return year + perch + month + perch + day;
}