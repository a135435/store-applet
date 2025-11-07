 /**企微侧边栏场景值 */
export const enum ScrmContextEnum {
    /**从联系人详情进入 */
    ContactProfile = 'contact_profile',
    /**从单聊会话的工具栏进入 */		
    SingleChatTools='single_chat_tools',	
    /**从群聊会话的工具栏进入 */
    GroupChatTools='group_chat_tools',
    /**从会话的聊天附件栏进入 */
    ChatAttachment='chat_attachment',
    /**从微信客服的工具栏进入 */
    SingleKfTools='single_kf_tools',
    /**除以上场景之外进入，例如工作台，聊天会话等 */
    Normal='normal'
}
  