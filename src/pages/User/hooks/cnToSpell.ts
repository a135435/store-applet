// 接收一个数组 根据数组项的name值从a-z排序 并将相同首字母的数据放到一个对象中返回一个新数组
interface AddressItem {
  code: string | number,
  name: string,
  children?: AddressItem[]
}
interface GroupedAddressItems {
  [key: string]: AddressItem[];
}
interface SortedAddressItemGroup {
  letter: string;
  items: AddressItem[];
}

export default function (arr: AddressItem[]): SortedAddressItemGroup[] {

  // 将数组按照 name 字段进行排序
  arr.sort((a, b) => a.name.localeCompare(b.name));
  const result: GroupedAddressItems = {};

  // 遍历排序后的数组
  for (let i = 0; i < arr.length; i++) {
    const item = arr[i];
    const firstLetter = item.name.charAt(0).toUpperCase();

    // 如果首字母不存在于结果对象中，则创建一个新数组作为值
    if (!result[firstLetter]) {
      result[firstLetter] = [];
    }

    // 将当前项添加到对应首字母的数组中
    result[firstLetter].push(item);
  }

  // 将结果对象转换为数组形式返回
  return Object.entries(result).map(([letter, items]) => ({
    letter,
    items,
  }));
}

// 中文转拼音




