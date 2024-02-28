import {ref} from 'vue'
export default function(){
	const skuList = ref([
		{
			name:"1疗程2盒",
			id:"1"
		},
		{
			name:"1疗程3盒",
			id:"2"
		},
		{
			name:"1疗程4盒",
			id:"3"
		},
		{
			name:"1疗程5盒",
			id:"4"
		},
		{
			name:"1疗程6盒",
			id:"5"
		},
		{
			name:"1疗程7盒",
			id:"6"
		},
	])
	const curSku = ref<string>(null)
	const changeSku = (id:string)=>{
		console.log(id,'id')
		if(id === curSku.value){
			curSku.value = ''
			return
		}
		curSku.value = id
	}
	const getSkus = async ()=>{
		
	}
	return {
		skuList,
		getSkus,
		curSku,
		changeSku
	}
}