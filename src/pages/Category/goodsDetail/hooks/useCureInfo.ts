import { ref } from "vue";
export default function () {
    const tagList = ref<any[]>([
        {
            id: 1,
            name: '标签一'
        },
        {
            id: 2,
            name: '标签二'
        },
        {
            id: 3,
            name: '标签三'
        },
        {
            id: 4,
            name: '标签一'
        },
        {
            id: 5,
            name: '标签二'
        },
        {
            id: 6,
            name: '标签三'
        },
    ])
    const handleCureCommit = ()=>{
        console.log('提交需求')
    }
    return {
        tagList,
        handleCureCommit
    }
}