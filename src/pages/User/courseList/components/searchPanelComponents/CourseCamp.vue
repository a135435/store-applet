<template>
    <view class="course-camp-container">
        <view class="tag-select">
            <view 
                v-for="(date, index) in courseData" 
                :key="date.id"
                class="data-tag-list" 
                @click="handlerSelectDate(date)"
            >
                <view :class="['date-tag', { 'active': searchDateName === date.name || (!searchDateName && date.id === '') }]">
                    <text>{{ date.name }}</text>
                </view>
            </view>
        </view>
        
        <view class="footer">
            <button class="btn btn-default" @click="onReast">重置</button>
            <button class="btn btn-primary" @click="onConfirm">确认</button>
        </view>
    </view>
</template>

<script setup>
import { ref } from 'vue'

const props = defineProps({
    courseData: {
        type: Array,
        default: () => []
    }
})

console.log('课程状态选项============》',props.courseData);


const emit = defineEmits(['update'])

const searchDateName = ref(null)
const searchId = ref(null)
const searchVal = ref(null)

const handlerSelectDate = (date) => {
    if (date.name === '全选') {
        searchDateName.value = ""
        searchId.value = ""
    } else {
        searchDateName.value = date.name
        searchId.value = date.id
    }
}

const onConfirm = () => {
    searchVal.value = {
        showTime: '1',
        statusName: searchDateName.value,
        statusKey: searchId.value,
        close: 'true'
    }
    emit('update', searchVal.value)
}

const onReast = () => {
    searchDateName.value = ""
    searchId.value = ""
    searchVal.value = {
        showTime: '1',
        statusName: "",
        statusKey: "",
        close: 'false'
    }
    emit('update', searchVal.value)
}
</script>

<style lang="scss" scoped>
.course-camp-container {
    width: 100%;
    background-color: #fff;
}

.tag-select {
    width: 95%;
    margin: auto;
    display: flex;
    padding: 16px 0 12px 0;
    border-radius: 4px;
    justify-content: space-around;
    flex-wrap: wrap;
    overflow-y: auto;
}

.data-tag-list {
    width: 48%;
}

.date-tag {
    text-align: center;
    height: 30px;
    width: 100%;
    background: #F8F8F8;
    color: #999999;
    line-height: 30px;
    font-size: 13px;
    border-radius: 4px;
    margin-bottom: 10px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    
    &.active {
        background: #E7F1FF;
        border: 1px solid #1677FF;
        color: #1677FF;
    }
}

.footer {
    padding: 5px 16px;
    display: flex;
    justify-content: space-between;
}

.btn {
    width: 48%;
    height: 40px;
    border-radius: 20px;
    border: none;
    font-size: 14px;
    
    &.btn-default {
        background-color: #f5f5f5;
        color: #333;
    }
    
    &.btn-primary {
        background-color: #1677FF;
        color: #fff;
    }
}
</style>