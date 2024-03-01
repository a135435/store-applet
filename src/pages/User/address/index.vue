<template>
	<view class="address">
		<van-radio-group :value="radio" >
			<view class="addressItem" v-for="(item, index) in addressArr" :key="index">
				<view class="itemInfo" @click="addAddress('edit',item)" >
					<view class="infoUser">
						<view class="infoLeft">
							<view class="name">{{ item.name }}</view>
							<view class="phone">{{ item.phone }}</view>
						</view>
						<view class="editIcon">
							<image src="@/static/images/user/edit.png" mode="scaleToFill" />
						</view>
					</view>
					<view class="infoDetail">{{ item.address }}</view>
				</view>
				<view class="itemOperate">
					<!-- 自定义属性 -->
					<view class="defaultAddress"  @click="onChange" :data-name=item.id >
						<van-radio use-icon-slot :value="radio"   >

							<!-- <image slot="icon" src="{{ radio === '1' ? icon.active : icon.normal }}" /> -->
							<view :class="radio === item.id ? 'radioIconCheck' : 'radioIcon'" slot="icon"></view>
						</van-radio>
						<text>默认地址</text>
						<!-- <radio :value="item.id" :checked="item.default" /> <text>默认地址</text> -->
					</view>
					<view class="deleteIcon">
						<image src="@/static/images/user/delete.png" mode="scaleToFill" />
						<text>删除</text>
					</view>
				</view>
			</view>
		</van-radio-group>

		<view class="footerBtn" >
			<van-button  color="linear-gradient(90deg,#FF8B03 0%,#FF4E01 100%)" @click="addAddress('add')" round type="default">添加新地址</van-button>
		</view>	
	</view>
</template>

<script lang="ts" setup >
import { ref, reactive, computed } from 'vue'
const radio = ref(1)

const addressArr = reactive([
	{
		id: 1,
		name: '李子禾',
		phone: '18888888888',
		address: '广东省深圳市南山区主机街道灵山东路3号东因科技园九号楼5楼',
		detailAddress: '广东省深圳市南山区主机街道灵山东路3号东因科技园九号楼5楼',
		default: true
	}, {
		id: 2,
		name: '超长超擦汗水水水水水尝试超长',
		phone: '18888888888',
		address: '广东省深圳市南山区主机街道灵山东路3号东因科技园九号楼5楼',
		detailAddress: '广东省深圳市南山区主机街道灵山东路3号东因科技园九号楼5楼',
		default: false
	}
])

const onChange = (e) => {
	radio.value = e.currentTarget.dataset.name
}

const addAddress = (type:string,info={}) => {
	uni.navigateTo({
		url: '/pages/User/address/addAddress?type='+type+'&data='+JSON.stringify(info)
	})
}

</script>

<style lang="scss" scoped >
.address {
	padding: 20rpx;

	.addressItem {
		margin-bottom: 20rpx;
		background: #fff;
		padding: 20rpx;
		box-sizing: border-box;
		margin-bottom: 20rpx;
		border-radius: 20rpx;

		.itemInfo {
			border-bottom: 1rpx solid #f8f8f8;

			.infoUser {
				display: flex;
				justify-content: space-between;

				.infoLeft {
					display: flex;

					.name {
						max-width: 410rpx;
						font-weight: 600;
						font-size: 32rpx;
						color: #333333;
						// 溢出显示省略号
						overflow: hidden;
						text-overflow: ellipsis;
						white-space: nowrap;
					}
					.phone {
						margin-left: 10rpx;
						font-size: 32rpx;
						color: #000;
					}
				}
				.editIcon {
					width: 32rpx;
					height: 32rpx;
					float: right;

					image {
						width: 100%;
						height: 100%;
					}
				}
			}

			.infoDetail {
				font-size: 26rpx;
				color: #666666;
				padding: 20rpx 0rpx 20rpx 0rpx;
			}
		}

		.itemOperate {
			margin-top: 20rpx;
			display: flex;
			justify-content: space-between;

			.defaultAddress {
				font-size: 28rpx;
				color: #666666;
				display: flex;
				align-items: center;
				justify-content: center;

				.radioIconCheck {
					width: 30rpx;
					height: 30rpx;
					border-radius: 50%;
					background-color: #ffffff !important;
					/* 边框颜色 */
					border: 1px solid #FF7D00;
					text-align: center;
					line-height: 28rpx;

					&::before {
						/* 将对号去掉 */
						content: '';
						display: inline-block;
						/*实心圆圈的大小*/
						width: 18rpx;
						height: 18rpx;
						/*将圆角设置成50%才是一个圆*/
						border-radius: 50%;
						/*圆圈颜色*/
						background-color: #FF7900;

					}
				}
				& text{
					margin-left: 5rpx;
				}

				.radioIcon {
					width: 30rpx;
					height: 30rpx;
					border-radius: 50%;
					background-color: #ffffff !important;
					/* 边框颜色 */
					border: 1px solid #8d8d8d;
				}

			}

			.deleteIcon {
				display: flex;
				align-items: center;

				image {
					width: 30rpx;
					height: 30rpx;
				}

				text {
					font-size: 28rpx;
					color: #666666;
				}
			}
		}

	}
	.footerBtn{
		position: fixed;
		left: 0px;
		bottom: 0rpx;
		width: 100%;
		background: #fff;
		box-sizing: border-box;
		padding:20rpx;
		::v-deep button {
            width: 100%;
			height: 80rpx;
            color: #fff !important;
        }
	}
}
</style>
<style>
page {
	background: #F8F8F8;
}
</style>

