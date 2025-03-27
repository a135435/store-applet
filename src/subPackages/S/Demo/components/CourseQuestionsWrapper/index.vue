<template>
    <view :class="['course-question-wrapper']">

        <view v-if="props.examMode" class="answer-progress-wrapper course-item-box-shadow">
           <view class="now-question-count question-count">{{ selectedCountComputed }}</view>
           <view class="progress-wrapper">
                <view 
                    class="progress-inner"
                    :style="{
                        width:`${Math.floor((selectedCountComputed/props.questionList.length)*100)}%`
                    }"
                ></view>
           </view>
           <view class="question-count">{{ props.questionList.length }}</view>
        </view>

        <view class="course-qa-list">
            <view 
                v-for="(question,questionIndex) in props.questionList" 
                :key="questionIndex"
                :id="`question-${question.questionId}`"
                class="question-item course-item-box-shadow"
            >
                <view 
                    :class="[
                        'course-qa-item',
                        `${questionIndex+1 == props.questionList.length?'last':''}`,
                        {'disaplay-result':props.type == CourseQuestionsWrapperTypeEnum.Result}
                    ]" 
                >
                    <p class="qa-title">
                        <span class="question-type">{{ question.answerCount == 1 ?'单选题':'多选题' }}</span>
                        <span class="question-content">{{`${questionIndex+1}. ${ question.questionTitle }`}}</span>
                       
                    </p>
                    <ul class="qa-options-list">
                        <li 
                            v-for="(option,index) in question.questionList" 
                            :class="[
                                `qa-option-item`,
                                `${index+1 == question.questionList.length?'last':''}`,
                                {'selected':isArray(props.value[option.questionId]) && props.value[option.questionId].includes(option.id)},
                                {'exam':props.examMode},
                                {'disabled':props.disabled},
                            ]" 
                            :key="index" 
                            @click="()=>handleOptionClick(option.id,option.questionId,question.answerCount)"
                        >
                            <p class="option-number">{{ option.number }}</p>
                            <p class="option-content">{{ option.name }}</p>


                            <!-- <p>{{ `${option.number}.${option.name}` }}</p> -->
                            <!-- <img 
                                v-show='isArray(props.value[option.questionId]) && props.value[option.questionId].includes(option.id)' 
                                :class='["selected-icon",{
                                    "active":isArray(props.value[option.questionId]) && props.value[option.questionId].includes(option.id)
                                }]' 
                                :src="props.examMode?SelectedExamIconSrc:SelectedIconSrc" 
                                alt=""
                            > -->
                        </li>
                    </ul>
                </view>
                <view 
                    v-if="props.type == CourseQuestionsWrapperTypeEnum.Result" 
                    :class="[
                        `question-result-wrapper`,
                        `${isAnswerCorrect(props.answerStatusList[questionIndex].selected,props.answerStatusList[questionIndex].correct)?'correct':'error'}`
                    ]"
                >
                    <span class="selected-value">已选答案:{{props.answerStatusList[questionIndex].selected.join(' ')}}</span>
                    <span class="correct-value">正确答案:{{props.answerStatusList[questionIndex].correct.join(' ')}}</span>
                </view>
            </view>
        </view>
    </view>
</template>
<script setup lang="ts">
import SelectedIconSrc from "@/subPackages/S/assets/image/system/account/selected.png"
import SelectedExamIconSrc from "@/subPackages/S/assets/image/system/account/selectedExam.png"
import type { QuestionList } from "../../../../../hooks/S/useExamDeatil";
import { computed, watch } from "vue";
import { CourseQuestionsWrapperTypeEnum, type CourseQuestionsWrapperResultItem } from "./type";
import { isArray, isObject } from "@/utils/isUtils";

type CourseQuestionsWrapperProps={
    value:{},
    questionList:QuestionList,
    examMode:boolean,
    disabled:boolean,
    type?:CourseQuestionsWrapperTypeEnum,
    answerStatusList?:Array<CourseQuestionsWrapperResultItem>
}
const props = withDefaults(defineProps<CourseQuestionsWrapperProps>(),{
    value:()=>({}),
    questionList:()=>[],
    examMode:false,
    disabled:true,
    type:CourseQuestionsWrapperTypeEnum.Exam
})
const emits = defineEmits<{
    (e:'update:value',value:Record<number,string>):void,
}>()

const selectedCountComputed = computed(()=>{
    if(isObject(props.value)){
        return Object.values(props.value).filter(item=>item.length !== 0).length
    }
    else return 0
})


function handleOptionClick(optionKey:string,index:string,count:number){
    if(props.disabled){
        return
    }
    else{
        const _temp = {...props.value}
        let _answerList = isArray(_temp[index])?_temp[index]:[]
        const optionIndex = _answerList.indexOf(optionKey)
        if(optionIndex == -1){
            if(count == 1){
                _answerList = [optionKey]
            }
            else{
                _answerList.push(optionKey)
            }
            
            // if(_answerList.length < count){
            //     _answerList.push(optionKey)
            // }
            // else{
            //     _answerList.splice(0,1,optionKey)
            // }
        }
        else{
            _answerList.splice(optionIndex,1)
        }
        _temp[index] = _answerList;
        emits('update:value',_temp)
    }
}
function isAnswerCorrect(selected,correctAnswer){
    const selectedList = isArray(selected)?selected:[]
    const correctAnswerList = isArray(correctAnswer)?correctAnswer:[]
    let flag = true
    for(let i = 0 ;i<selectedList.length;i++){
        if(!correctAnswerList.includes(selectedList[i])){
            return false
        }
    }
    return flag

}
watch(()=>props.questionList,(newVal)=>{
    console.log(newVal);
})
</script>
<style scoped lang="less">
@import "@/styles/defaultVar.less";
@import "@/styles/courseDefault.less";
    .course-question-wrapper{
        // padding: @default-padding;
        // background-color: #fff;
        // height: 100%;
        width: 100%;
        padding:12px 12px 0px;
        // overflow: auto;
        box-sizing: border-box;         
        .course-qa-list{
            .question-item{
                margin-bottom: 10px;
                border-radius: 12px;
                overflow: hidden;
            }

            // overflow: auto;
            .course-qa-item{
                width: 100%;
                box-sizing: border-box;
                padding: @default-padding;
                
                background: #FFFFFF;
                
                &.disaplay-result{
                    margin-bottom: 0px;
                    border-top-right-radius: 10px;
                    border-top-left-radius: 10px;
                    border-bottom-left-radius: 0px;
                    border-bottom-right-radius: 0px;
                }
                .qa-title{
                    position: relative;
                    color: #333333;
                    font-weight: 600;
                    line-height: 23px;
                    margin-bottom: 15px;
                    font-size: 16px;
                    word-break: break-all;
                    .question-type{
                        position: absolute;
                        top: 0px;
                        line-height: 19px;
                        left: 0px;
                        z-index: 2;
                        font-weight: 100;
                        font-size: 12px;
                        color: #fff;
                        background: linear-gradient(106deg, #FFA98A 0%, #FF4747 80%);
                        border-radius: 5px;
                        padding: 2px 3px;
                        box-sizing: border-box;
                    }
                    .question-content{
                        display: inline-block;
                        text-indent: 50px;
                    }
                }
                .qa-option-item{
                    color:#333;
                    display: flex;
                    align-items: center;
                    line-height: 16px;
                    font-size: 14px;
                    box-sizing: border-box;
                    padding: 9px 17px;
                    border-radius: 8px;
                    background: #F6F6F6;
                    margin-bottom: 8px;
                    transition: 0.2s background-color ease-in-out;
                    cursor: pointer;
                    .option-number{
                        font-weight: 600;
                        border-right: 1px #DCDCDC solid;
                        padding-right: 12px;
                    }
                    .option-content{
                        flex: 1;
                        padding-left: 12px;
                        box-sizing: border-box;
                    }


                    &.last{
                        margin-bottom: 0px;
                    }
                    // p{
                    //     flex:1;
                    // }
                    &.disabled{
                        color:#999999;
                    }
                    &.selected.exam{
                        background-color: #ECEEFF;
                        // color:#ECEEFF;
                    }
                    &.selected{
                        background-color: #E7F1FF;
                        // color:@primary-color;
                    }
                }
          
            }
            
        }
        .question-result-wrapper{
            display: flex;
            justify-content: flex-end;
            height: 38px;
            width: 100%;
            align-items: center;
            padding:6px 12px;
            border-bottom-left-radius: 10px;
            border-bottom-right-radius: 10px;
            box-sizing: border-box;
            margin-bottom: 10px;
            &.correct{
                background: #E5F7E9;
                color:#00B42A;
            }
            &.error{
                background:rgba(255, 71, 71,0.1); 
                color:#FF4747;
            }
            .selected-value{
                padding-right: 8px;
                margin-right: 8px;
                border-right: 1px solid rgba(0,0,0,0.05);
            }
            .correct-value{
                color: #333333;
            }
        }
        .selected-icon{
            width:20px;
            height: 20px;
            margin-left: 10px;
            opacity: 0;
            transition: 0.1s opacity ease-in-out;
            &.active{
                opacity:1;
            }
        }
    }
    .answer-progress-wrapper{
        height: 48px;
        background: #FFFFFF;
        border-radius: 12px;
        display: flex;
        padding: 14px 16px;
        width: 100%;
        box-sizing: border-box;
        align-items: center;
        justify-content: space-around;
        margin-bottom: 12px;
        .question-count{
            color: #666666;
            font-size: 14px;
            font-weight: 600;
            &.now-question-count{
                color: #4051FF;
            }
        }
        .progress-wrapper{
            height: 8px;
            width: 100%;
            background: #F8F8F8;
            border-radius: 99px;
            overflow: hidden;
            position: relative;
            margin: 0px 10px;
            .progress-inner{
                position:relative;
                left: 0px;
                top:0px;
                z-index: 10;
                transition: width ease-in-out 0.2s;
                border-radius: 99px;
                width: 0%;
                background: linear-gradient( 90deg, #809DFF 0%, #4051FF 100%);
                height: 100%;
            }   
        }
    }
</style>