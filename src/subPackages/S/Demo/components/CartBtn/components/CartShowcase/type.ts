export interface RecommendProductInfo{
    /**商品id */
    id:string,
    /**商品图片 */
    imgSrc:string,
     /**商品标题 */
    title:string,
     /**商品价格，单位分 */
    price:number,
     /**推荐展示时间,单位m秒 */
    showTime:number,
     /**商品推送位置，0左1右 */
    productPosition:0|1,
    /**商品是否在促销 */
    isActvity:boolean,
    /** 1:普通商品 2:积分商品 */
    productType: 1 | 2
}