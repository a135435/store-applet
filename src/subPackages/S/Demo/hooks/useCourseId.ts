import { useUserStore } from "@/stores/S/user";

export function useCourseId(){
    const userStore = useUserStore()
    const courseId = userStore.courseState
    return {
        courseId
    }
}