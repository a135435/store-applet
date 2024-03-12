import { isString } from "@/utils/isUtils";

export default function (start: number, end: number, target: number | string): string {
  const replace = (start: number, end: number, target: string): string => {
    // 从start开始到end结束的字符串替换为*号
    const before = target.slice(0, start);
    const after = target.slice(end);
    const replacement = "*".repeat(end > target.length ? target.length-start : end - start);
    return before + replacement + after;
  };

  // 判断是不是字符串
  if (isString(target)) {
    return replace(start, end, target);
  } else {
    return replace(start, end, target.toString());
  }
}
