<template>
    <web-view :src="srcRef"></web-view>
</template>
<script setup lang="ts">
import { onLoad } from "@dcloudio/uni-app";
import { ref } from "vue";
let srcRef = ref('')
    onLoad((options)=>{
        srcRef.value = decodeURIComponent(options.src || '')
        uni.setNavigationBarTitle({
	        title: options.title || '文档'
        });
    })
</script>