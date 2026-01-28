export function isSunUp(lat: number, lng: number): boolean {
    const date = new Date();

    const times = getTimes(date, lat, lng);
    const now = date.getTime();

    // 容错：如果计算结果无效，使用系统时间兜底 (6:00 - 18:00)
    if (isNaN(times.sunrise.getTime()) || isNaN(times.sunset.getTime())) {
        const h = date.getHours();
        return h >= 6 && h < 18;
    }

    return now >= times.sunrise.getTime() && now < times.sunset.getTime();
}

function getTimes(date: Date, lat: number, lng: number) {
    const rad = Math.PI / 180;

    // 太阳赤纬 (Solar Declination) 近似公式
    const dayOfYear = Math.floor((date.getTime() - new Date(date.getFullYear(), 0, 0).getTime()) / 86400000);
    const declination = 23.44 * Math.sin(rad * (360 / 365) * (dayOfYear - 81));

    // 时角 (Hour Angle)
    // cos(H) = (sin(-0.83) - sin(lat) * sin(dec)) / (cos(lat) * cos(dec))
    // -0.83 是日出日落时的太阳高度修正
    const latRad = lat * rad;
    const decRad = declination * rad;
    const cosH = (Math.sin(-0.83 * rad) - Math.sin(latRad) * Math.sin(decRad)) / (Math.cos(latRad) * Math.cos(decRad));

    // 极昼极夜处理
    if (cosH < -1 || cosH > 1) {
        return { sunrise: new Date("Invalid"), sunset: new Date("Invalid") };
    }

    const H = Math.acos(cosH) * 180 / Math.PI; // degrees

    // 重新计算：
    const noon = new Date(date);
    noon.setHours(12, 0, 0, 0);
    const halfDaySeconds = (H * 4) * 60 * 1000;

    // 这是一个基于本地正午的估算，误差在 1 小时内，足够用于日夜切换
    return {
        sunrise: new Date(noon.getTime() - halfDaySeconds),
        sunset: new Date(noon.getTime() + halfDaySeconds)
    };
}
