/**
 * @module useHangUpCheck
 * @description 防挂机检测（直播/录播观看页共用）。
 *
 * 配置来源：课程详情接口（/applet/live/answerDetail）返回的
 * hangUpEnable / hangUpMinMinutes / hangUpMaxMinutes / hangUpTips。
 *
 * 行为：
 * - 开启后，播放期间按 [min, max] 分钟随机间隔触发：
 *   调用 onTrigger（暂停视频 + 红包倒计时）并弹出确认弹窗；
 * - 用户点确定后调用 onResume 恢复，并重新随机计时；
 * - 暂停播放（用户手动暂停 / 页面隐藏）时外部应调用 stopHangUpCheck 停表；
 * - hangUpEnable 为 false/null 或间隔配置非法时不启用；
 * - hangUpTips 为多条（换行分隔）时每次触发随机抽取一条展示。
 */
import { ref, onUnmounted } from 'vue';
import { getRandomValByRange } from '@/utils/S/commonUtils';

export interface HangUpConfig {
    /**防挂机开关。true=开启；false/null=关闭（取自课程配置）*/
    hangUpEnable: boolean;
    /**防挂机最小出间隔（分钟）*/
    hangUpMinMinutes: number;
    /**防挂机最大出间隔（分钟）*/
    hangUpMaxMinutes: number;
    /**防挂机提示文案（整体文案，随防挂机弹窗展示）*/
    hangUpTips: string;
}

export interface UseHangUpCheckOptions {
    /**实时读取防挂机配置（详情接口异步写入，故传函数）*/
    getConfig: () => (HangUpConfig | undefined);
    /**触发防挂机：暂停视频 + 红包倒计时*/
    onTrigger: () => void;
    /**确认继续：恢复视频 + 红包倒计时*/
    onResume: () => void;
}

export function useHangUpCheck(options: UseHangUpCheckOptions) {
    /**防挂机弹窗显隐 */
    const hangUpPopupShowRef = ref(false);
    /**弹窗提示文案（后端 hangUpTips）*/
    const hangUpTipsRef = ref('');
    /**随机间隔定时器 */
    let hangUpTimer: ReturnType<typeof setTimeout> | null = null;

    function readValidConfig(): (HangUpConfig & { delayMinutes: number }) | null {
        const cfg = options.getConfig();
        if (!cfg || cfg.hangUpEnable !== true) return null;
        const min = Number(cfg.hangUpMinMinutes) || 0;
        const max = Number(cfg.hangUpMaxMinutes) || 0;
        // 间隔配置非法（均 <=0）视为未启用
        if (min <= 0 && max <= 0) return null;
        const _min = Math.min(min, max) || Math.max(min, max);
        const _max = Math.max(min, max);
        return { ...cfg, delayMinutes: getRandomValByRange(_min, _max) || 1 };
    }

    /**开始/恢复防挂机计时（已计时中则跳过，避免播放事件重复重置）*/
    function startHangUpCheck() {
        if (hangUpTimer) return;
        const cfg = readValidConfig();
        if (!cfg) return;
        hangUpTimer = setTimeout(() => {
            hangUpTimer = null;
            triggerHangUp(cfg.hangUpTips);
        }, cfg.delayMinutes * 60 * 1000);
    }

    /**停止防挂机计时（用户暂停/页面隐藏时调用，不清弹窗状态）*/
    function stopHangUpCheck() {
        if (hangUpTimer) {
            clearTimeout(hangUpTimer);
            hangUpTimer = null;
        }
    }

    function triggerHangUp(tips: string) {
        if (hangUpPopupShowRef.value) return;
        hangUpTipsRef.value = pickRandomTip(tips);
        hangUpPopupShowRef.value = true;
        options.onTrigger();
    }

    /**
     * 文案为多条（换行分隔）时随机抽取一条展示，单条/空值返回空串
     */
    function pickRandomTip(tips: string): string {
        const lines = String(tips || '')
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean);
        if (!lines.length) return '';
        return lines[Math.floor(Math.random() * lines.length)];
    }

    /**弹窗确定：恢复播放业务并重新随机计时*/
    function handleHangUpConfirm() {
        hangUpPopupShowRef.value = false;
        options.onResume();
        startHangUpCheck();
    }

    /**活跃交互（如发送聊天/答题提交）重置计时：清当前计时并重新随机（弹窗展示中不重置）*/
    function resetHangUpCheck() {
        if (hangUpPopupShowRef.value) return;
        // 仅当计时进行中才重置：视频暂停时本就无计时（PAUSED 已停表），
        // 避免暂停期间的互动把计时误拉起（防挂机仅在播放期间计时）
        if (!hangUpTimer) return;
        stopHangUpCheck();
        startHangUpCheck();
    }

    onUnmounted(stopHangUpCheck);

    return {
        hangUpPopupShowRef,
        hangUpTipsRef,
        startHangUpCheck,
        stopHangUpCheck,
        handleHangUpConfirm,
        resetHangUpCheck,
    };
}
