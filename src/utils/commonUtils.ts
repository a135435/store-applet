import { isString, isNullOrUnDef } from "@/utils/isUtils";
//销量显示
export const saleComputedSum = (sale: number): string => {
  if (isNullOrUnDef(sale)) {
    throw new Error("It can't be empty");
  }
  if (isString(sale)) {
    sale = Number(sale);
  }
  const UNIT = "+";
  const maxSize = 10000;
  const minSize = 10;
  const spaceNum = 3;
  const countAmass = [10, 100, 1000];
  const upperArr = [];
  if (sale <= minSize) {
    return minSize + UNIT;
  }
  if (sale >= maxSize) {
    return maxSize + UNIT;
  }
  if (sale > minSize && sale < maxSize) {
    for (let i = 0; i < spaceNum; i++) {
      for (let index = 1; index < minSize; index++) {
        upperArr.push(index*countAmass[i]);
      }
    }
    const diffNums = upperArr.map((num) => sale - num).filter(num=>num>=0)
    const minDiff = Math.min(...diffNums);
    const upper = upperArr.find((num) => sale - num === minDiff) || sale;
    return upper + UNIT;
  }
};
