<template>
    <view class="userColumn">
        <view class="columnRightTitle">当前栏目</view>
        <view class="columnList" @click.stop="handleColumnClick">
            {{ active }}
            <view class="dropdown-arrow" :class="{ 'rotated': isRotated }">▼</view>
            <!-- 下拉列表 -->
            <view class="dropdown-list" v-show="isRotated">
                <view 
                    class="dropdown-item" 
                    v-for="(item, index) in columnList" 
                    :key="index"
                    :class="{ 'active': item === active }"
                    @click.stop="selectItem(item)"
                >
                    {{ item }}
                </view>
            </view>
        </view>
        
    </view>
</template>
<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { userColumnState } from '@/utils/userColumnState'

const props = defineProps({
    columnList: {
        type: Array,
        default: () => ['栏目一', '栏目二', '栏目三', '栏目四', '栏目五']
    },
})

const active = ref(props.columnList[0])
const isRotated = ref(false)

const emits = defineEmits(['changeActive'])

// 状态监听器取消函数
let unsubscribe = null

// 组件挂载时设置初始状态并添加监听器
onMounted(() => {
    // 如果全局状态为空，使用当前组件的初始值
    const globalValue = userColumnState.getActiveValue()
    if (globalValue && props.columnList.includes(globalValue)) {
        active.value = globalValue
    } else {
        // 设置全局状态为当前组件的初始值
        userColumnState.setActiveValue(active.value)
    }
    
    // 添加状态监听器
    unsubscribe = userColumnState.addListener((newValue) => {
        if (props.columnList.includes(newValue)) {
            active.value = newValue
        }
    })
})

// 组件卸载时移除监听器
onUnmounted(() => {
    if (unsubscribe) {
        unsubscribe()
    }
})

// 监听active变化，同步到全局状态
watch(active, (newValue) => {
    userColumnState.setActiveValue(newValue)
}, { immediate: false })

const handleColumnClick = (e) => {
    isRotated.value = !isRotated.value
    emits('changeActive', active.value)
}

const selectItem = (item) => {
    active.value = item
    isRotated.value = false
    emits('changeActive', item)
}

</script>
<style lang="scss" scoped>
.userColumn {
    width: 100%;
    height: 100%;
    display: flex;
    font-size: 24rpx;
    align-items: center;

    .columnRightTitle {
        height: 100%;
        color: #000000;
        margin-right: 8rpx;
    }

    .columnList {
        flex: 1;
        font-size: 22rpx !important;
        border-width: 1px;
        border-style: solid;
        background-color: white;
        border-color: #777777;
        padding-left: 6rpx;
        position: relative;
        cursor: pointer;
        
        .dropdown-arrow {
            position: absolute;
            right: 8rpx;
            top: 50%;
            transform: translateY(-50%);
            font-size: 20rpx;
            color: #666666;
            transition: transform 0.3s ease;
            
            &.rotated {
                transform: translateY(-50%) rotate(180deg);
            }
        }
        
        .dropdown-list {
            position: absolute;
            top: 100%;
            left: -1px;
            right: -1px;
            background-color: white;
            border: 1px solid #777777;
            border-top: none;
            z-index: 9999;
            max-height: 200rpx;
            overflow-y: auto;
            
            .dropdown-item {
                padding: 8rpx 6rpx;
                font-size: 22rpx;
                color: #333333;
                border-bottom: 1px solid #f0f0f0;
                transition: all 0.2s ease;
                
                &:last-child {
                    border-bottom: none;
                }
                
                &:hover {
                    background-color: #f5f5f5;
                }
                
                &.active {
                    color: #1677FF;
                    background-color: #f0f8ff;
                }
            }
        }
    }
}
</style>