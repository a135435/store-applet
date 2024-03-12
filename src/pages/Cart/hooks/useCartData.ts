import { ref,reactive } from "vue"
export default function(){
	const pageVo = reactive({
		current:1,
		size:50,
		total:0
	})
	const cartList = ref([
		{
			id: '1',
			price: '10',
			skuList: [
				{
					name: "1疗程2盒",
					id: "1"
				},
				{
					name: "2疗程2盒",
					id: "2"
				},
			],
			img: "https://img0.baidu.com/it/u=370870568,48472911&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1709139600&t=4e9a0e9a5e4f4885909d3074098c4a17",
			isCheck: false,
			cartNum: 1,
			stockStatus: 0,
			goodName: "商品名称啊实打实打算大苏打啊实打实大苏打实打实的啊实打实",
		},
		{
			id: '2',
			price: '10',
			stockStatus: 1,
			skuList: [
				{
					name: "1疗程2盒",
					id: "1"
				},
			],
			img: "https://img0.baidu.com/it/u=370870568,48472911&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1709139600&t=4e9a0e9a5e4f4885909d3074098c4a17",
			isCheck: false,
			cartNum: 1,
			goodName: "商品名称啊实打实打算大苏打啊实打实大苏打实打实的啊实打实",
		},
	])
	const loading = ref<boolean>(false)
	const getList = ()=>{
		
	}
	const handleLoad = ()=>{
		if(pageVo.current*pageVo.size<pageVo.total){
			
		}
	}
	return {
		loading,
		cartList,
		getList,
		handleLoad
	}
}