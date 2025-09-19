<template>
    <view class="train-camp-container">
        <view class="course-wrapper">
            <!-- 侧边栏（非今日模式下显示） -->
            <view class="sidebar-wrapper" v-if="activeTabVal !== 1">
                <scroll-view class="sidebar-scroll" scroll-y="true">
                    <view class="sidebar">
                        <view 
                            v-for="(cate, index) in sidebarList" 
                            :key="cate.value"
                            :class="['sidebar-item', { 'sidebar-item-active': sideBarRef === index }]"
                            @click="handleSidebarClick(index)"
                        >
                            <text class="sidebar-text">{{ cate.label }}</text>
                        </view>
                    </view>
                </scroll-view>
            </view>
            
            <!-- 内容区域 -->
            <view class="course-content">
                <view class="course-content-list">
                    <!-- 训练营标题 -->
                    <view class="title">
                        <text>训练营</text>
                    </view>
                    
                    <!-- 训练营列表 -->
                    <view v-if="dateTypeList.length > 0">
                        <scroll-view 
                            class="content-scroll" 
                            scroll-y="true"
                            @scrolltolower="onCourseNextPageLoad"
                            :lower-threshold="100"
                        >
                            <view class="tag-select">
                                <view 
                                    v-for="(date, key) in dateTypeList" 
                                    :key="key"
                                    class="data-tag-list" 
                                    @click="handlerSelectDate(date)"
                                >
                                    <view :class="['date-tag', { 'active': searchDateName === date.text }]">
                                        <text>{{ date.text }}</text>
                                    </view>
                                </view>
                            </view>
                            
                            <!-- 加载指示器 -->
                            <view v-if="_isLoadingRef" class="loading-indicator">
                                <text>加载中...</text>
                            </view>
                        </scroll-view>
                    </view>
                    
                    <!-- 空状态 -->
                    <view v-else class="empty-container">
                        <image class="empty-image" :src="emptyImgSrc" mode="aspectFit"></image>
                        <text class="empty-text">{{ emptyDescription }}</text>
                    </view>
                    
                    <!-- 营期标题 -->
                    <view class="title">
                        <text>营期</text>
                    </view>
                    
                    <!-- 营期列表 -->
                    <view v-if="campList.length > 0">
                        <scroll-view 
                            class="content-scroll" 
                            scroll-y="true"
                            @scrolltolower="onCateNextPageLoad"
                            :lower-threshold="100"
                        >
                            <view class="tag-select">
                                <view 
                                    v-for="(date, key) in campList" 
                                    :key="key"
                                    class="data-tag-list" 
                                    @click="handlerSelectCamp(date)"
                                >
                                    <view :class="['date-tag', { 'active': searchPeriodId === date.id }]">
                                        <text>{{ date.name }}</text>
                                    </view>
                                </view>
                            </view>
                            
                            <!-- 加载指示器 -->
                            <view v-if="isLoadingRef" class="loading-indicator">
                                <text>加载中...</text>
                            </view>
                        </scroll-view>
                    </view>
                </view>
            </view>
        </view>
        
        <!-- 底部按钮 -->
        <view class="footer">
            <button class="btn btn-default" @click="onReast">重置</button>
            <button class="btn btn-primary" @click="onConfirm">确认</button>
        </view>
    </view>
</template>

<script setup lang="ts">
import { ref, reactive, computed, nextTick, onMounted } from 'vue'
import { getCampList, pageOperationPeriod } from "@/services/api/S/stream";
import { useMessages } from "@/hooks/S/useMessage";
import { createCacheStorage } from "@/utils/cache/storage";
import { CacheConfig } from "@/utils/cache/Sconfig";

// 定义组件props
const props = defineProps({
    activeTabVal: {
        type: Number,
        default: 1
    }
});

// 定义组件emits
const emits = defineEmits<{
    update: [value: any]
}>();

// 响应式数据
const sideBarRef = ref(0);
const _isLoadingRef = ref(false);
const isLoadingRef = ref(false);
const isCatePageLoadingFinishRef = ref(false);
const isCoursePageLoadingFinishRef = ref(false);

onMounted(() => {
    showTimes.value = props.activeTabVal == 1 ? today.value : tabVal.value[0].value;
    campConfigCache = createCacheStorage(CacheConfig.CampConfig);
    messageHooks = useMessages();
    onLoad(); // 自动加载
});

// 分页数据
const catePageVO = reactive({
    current: 1,
    size: 30,
    total: 1
});

const campPageVO = reactive({
    size: 20,
    current: 1,
    total: 1
});

// 搜索相关数据
const searchDateName = ref('');
const campId = ref('');
const searchCampName = ref('');
const searchPeriodId = ref('');
const searchDate = ref({});
const dateTypeList = ref([]);
const campList = ref([]);

// 时间相关数据
const today = ref('1');
const showTimes = ref('');
const selectTime = ref('');
const sideChange = ref(0);

// 数据范围枚举
const courseCateListRef = [
    { label: '明日', value: -2 },
    { label: '后天', value: -3 },
    { label: '1周内', value: -7 },
    { label: '1月内', value: -8 },
    { label: '1月之后', value: -9 }
];

const finishedListRef = [
    { label: '昨日', value: 2 },
    { label: '前天', value: 3 },
    { label: '前7天', value: 7 },
    { label: '前1月', value: 8 },
    { label: '1月之前', value: 9 }
];

// 缓存和消息hooks
let campConfigCache: any;
let messageHooks: any;

// 计算属性
const sidebarList = computed(() => {
    return props.activeTabVal == 0 ? courseCateListRef : finishedListRef;
});

const tabVal = computed(() => {
    return props.activeTabVal == 0 ? courseCateListRef : finishedListRef;
});

const emptyDescription = computed(() => {
    return '管理员疯狂创建中';
});

const emptyImgSrc = computed(() => {
    return '/static/images/empty/no_course.png';
});

// API调用方法
const getAllCamp = async (time?: any) => {
    if (selectTime.value !== '') {
        showTimes.value = selectTime.value;
    } else {
        showTimes.value = props.activeTabVal == 1 ? today.value : tabVal.value[0].value;
    }
    
    let _resp;
    _isLoadingRef.value = true;
    
    if (time !== undefined) {
        showTimes.value = time;
    }
    
    try {
        _resp = await getCampList({
            data: {
                showTime: showTimes.value,
                playStatus: '',
                menuTab: props.activeTabVal,
            },
            pageVO: {
                current: campPageVO.current,
                size: campPageVO.size
            },
        });
    } catch (e) {
        console.log(e);
        messageHooks.createMessageError('获取训练营异常');
        return;
    } finally {
        _isLoadingRef.value = false;
    }
    
    const { current, total, size, records } = _resp;
    campPageVO.current = Number(current);
    campPageVO.size = Number(size);
    campPageVO.total = Number(total);
    
    const _tempList = dateTypeList.value;
    dateTypeList.value = [
        ..._tempList,
        ...records.map((item: any) => ({
            text: item.text || item.name,
            value: item.id
        }))
    ];
    
    if (campPageVO.current * campPageVO.size >= campPageVO.total) {
        isCoursePageLoadingFinishRef.value = true;
    } else {
        isCoursePageLoadingFinishRef.value = false;
    }
    
    if (dateTypeList.value.length === 0) {
        campList.value = [];
    }
};

const getCourseCateList = async (params: any) => {
    isLoadingRef.value = true;
    
    try {
        const { current, size, total, records } = await pageOperationPeriod({
            data: {
                showTime: showTimes.value,
                playStatus: '',
                menuTab: props.activeTabVal,
                campId: params
            },
            pageVO: {
                current: catePageVO.current,
                size: catePageVO.size
            },
        });
        
        catePageVO.current = Number(current);
        catePageVO.size = Number(size);
        catePageVO.total = Number(total);
        
        const _catList = campList.value;
        campList.value = [
            ..._catList,
            ...records.map((item: any) => ({
                name: item.name,
                id: item.id
            }))
        ];
        debugger
        console.log(campList.value);
        
        if (catePageVO.current * catePageVO.size >= catePageVO.total) {
            isCatePageLoadingFinishRef.value = true;
        } else {
            isCatePageLoadingFinishRef.value = false;
        }
    } catch (e) {
        console.log(e);
        messageHooks.createMessageError('获取营期异常');
    } finally {
        isLoadingRef.value = false;
    }
};

// 事件处理方法
const onCateNextPageLoad = () => {
    if (catePageVO.current * catePageVO.size < catePageVO.total) {
        catePageVO.current++;
        getCourseCateList(campId.value);
    }
};

const onCourseNextPageLoad = () => {
    if (campPageVO.current * campPageVO.size < campPageVO.total) {
        campPageVO.current++;
        getAllCamp(showTimes.value);
    }
};

// 在 handlerSelectDate 方法中添加强制更新
const handlerSelectDate = (date: any) => {
    searchDateName.value = date.text;
    campId.value = date.value;
    searchCampName.value = '';
    searchPeriodId.value = '';
    catePageVO.current = 1;
    isCatePageLoadingFinishRef.value = false;
    campList.value = []; // 先清空
    // 使用 nextTick 确保 DOM 更新
    nextTick(() => {
        getCourseCateList(date.value);
    });
};

const handlerSelectCamp = (data: any) => {
    searchCampName.value = data.name;
    searchPeriodId.value = data.id;
};

const handleSidebarClick = (index: number) => {
    sideBarRef.value = index;
    nextTick(() => {
        searchDateName.value = "";
        campId.value = "";
        searchCampName.value = '';
        searchPeriodId.value = '';
        showTimes.value = tabVal.value[index]?.value;
        dateTypeList.value = [];
        campList.value = [];
        selectTime.value = tabVal.value[index]?.value;
        getAllCamp(showTimes.value);
    });
};

const onConfirm = () => {
    const dateRangeTypeList = props.activeTabVal == 0 ? courseCateListRef : finishedListRef;
    searchDate.value = {
        showTime: showTimes.value,
        trainName: searchDateName.value,
        campId: campId.value,
        periodName: searchCampName.value,
        periodId: searchPeriodId.value,
        close: 'true',
        dateRangeType: dateRangeTypeList[sideBarRef.value].value
    };
    emits('update', searchDate.value);
    sideChange.value = sideBarRef.value;
};

const onReast = () => {
    searchDateName.value = "";
    searchCampName.value = "";
    campId.value = "";
    searchPeriodId.value = "";
    campList.value = [];
    searchDate.value = {
        showTime: showTimes.value,
        trainName: searchDateName.value,
        campId: campId.value,
        periodName: searchCampName.value,
        periodId: searchPeriodId.value,
        close: 'false',
        isReset: true
    };
    emits('update', searchDate.value);
    sideChange.value = sideBarRef.value;
};

const onLoad = () => {
    campPageVO.current = 1;
    dateTypeList.value = [];
    selectTime.value = '';
    sideBarRef.value = 0;
    if (sideChange.value !== 0 && props.activeTabVal != 1) {
        // 保持原有逻辑
    } else {
        getAllCamp();
    }
};

const sideValue = () => {
    selectTime.value = '';
    sideBarRef.value = 0;
    searchDate.value = {
        showTime: showTimes.value,
        trainName: searchDateName.value,
        campId: campId.value,
        periodName: searchCampName.value,
        periodId: searchPeriodId.value,
        close: 'false'
    };
    emits('update', searchDate.value);
};

// 初始化
onMounted(() => {
    showTimes.value = props.activeTabVal == 1 ? today.value : tabVal.value[0].value;
    campConfigCache = createCacheStorage(CacheConfig.CampConfig);
    messageHooks = useMessages();
});

// 暴露方法给父组件调用
defineExpose({
    onLoad,
    onReast,
    sideValue
});
</script>

<style lang="scss" scoped>
.train-camp-container {
    width: 100%;
    height: 50vh;
    box-sizing: border-box;
}

.course-wrapper {
    display: flex;
    width: 100%;
    height: calc(100% - 64px);
}

.sidebar-wrapper {
    background-color: #F8F8F8;
    width: 80px;
}

.sidebar-scroll {
    height: 100%;
}

.sidebar {
    height: 100%;
}

.sidebar-item {
    padding: 12px 8px;
    text-align: center;
    border-bottom: 1px solid #eee;
    background-color: #F8F8F8;
    
    &.sidebar-item-active {
        background-color: #fff;
    }
}

.sidebar-text {
    font-size: 14px;
    color: #333;
}

.course-content {
    flex: 1;
    height: 100%;
    overflow: hidden;
}

.course-content-list {
    flex: 1;
    background-color: white;
    padding: 0px 12px;
    height: 100%;
    box-sizing: border-box;
    overflow: scroll;
}

.content-scroll {
    height: 200px;
    overflow-y: auto;
}

.title {
    width: 95%;
    padding: 20px 0 10px 0;
    display: flex;
    justify-content: space-between;
    
    text {
        font-size: 16px;
        font-weight: bold;
        color: #333;
    }
}

.tag-select {
    width: 100%;
    min-height: 50px;
    margin: auto;
    display: flex;
    border-radius: 4px;
    justify-content: space-between;
    flex-wrap: wrap;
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

.empty-container {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 40px 20px;
}

.empty-image {
    width: 220px;
    height: 132px;
    margin-bottom: 16px;
}

.empty-text {
    font-size: 14px;
    color: #999;
}

.loading-indicator {
    text-align: center;
    padding: 20px;
    
    text {
        font-size: 14px;
        color: #999;
    }
}

.footer {
    display: flex;
    justify-content: space-between;
    padding: 10px;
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