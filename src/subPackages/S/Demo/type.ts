export const enum RoomStyleEnum{
    'NotReady' = -1,
    "course"=1,
    'stream'
}

export const enum CourseStatusEnum{
    /**初始化状态 */
    idle=-1,
    /**状态正常 */
    success=0,
    /**拉黑 */
    block=1,
    /**无权限 */
    noAuth=2,
     /**视频过期 */
    expriration=3,
     /**链接失效 */
    linkFail=4,
     /**未找到相关课程 */
    notFound=5,
     /**非会员不能答题 */
    notMember=6,
     /**课程未开始 */
    courseNotStreaming=7,
     /**客服解除注册 */
    groupMgrDeleted=8,
    /**踢出房间 */
    kickoff=9,
    /**不在可见范围之内 */
    notAvaiable=10,
    /**会员注册通道已关闭 */
    closeRegister = 15,
    /** 代码判断是否过期 */
    FEExpriration=1001,
    notConfirm=11,
    /**课程还没开始 */
    FECountDown = 18
}
export const enum IMServiceStatusEnum{
    isNotReady,
    Ready
}