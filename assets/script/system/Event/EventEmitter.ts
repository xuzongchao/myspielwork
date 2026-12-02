/**
 * 支持上下文绑定的通用事件系统类
 * 解决回调函数中 this 指向错误的问题
 */
export class EventEmitter<Events extends Record<string, any[]>> {
  // 扩展监听器结构，增加 context 存储上下文
  private listeners: {
    [K in keyof Events]?: Array<{
      handler: (...args: Events[K]) => void;
      once: boolean;
      context?: any; // 新增：存储绑定的上下文（this）
    }>;
  } = {};

  /**
   * 注册事件监听（新增 context 参数）
   * @param event 事件名称
   * @param handler 事件处理函数
   * @param context 回调函数的 this 指向（可选）
   * @param once 是否只执行一次（默认 false）
   */
  on<K extends keyof Events>(
    event: K,
    handler: (...args: Events[K]) => void,
    context?: any, // 新增：上下文参数
    once: boolean = false
  ): void {
    if (!this.listeners[event]) {
      this.listeners[event] = [];
    }
    this.listeners[event]!.push({ handler, context, once });
  }

  /**
   * 注册一次性事件监听（同步新增 context 参数）
   */
  once<K extends keyof Events>(
    event: K,
    handler: (...args: Events[K]) => void,
    context?: any // 新增：上下文参数
  ): void {
    this.on(event, handler, context, true);
  }

  /**
   * 触发指定事件（核心修改：执行时绑定上下文）
   */
  emit<K extends keyof Events>(event: K, ...args: Events[K]): void {
    const eventListeners = this.listeners[event];
    if (!eventListeners || eventListeners.length === 0) {
      return;
    }

    const listenersToExecute = [...eventListeners];
    for (const listener of listenersToExecute) {
      // 关键：使用 call 绑定上下文，保证 this 指向正确
      listener.handler.call(listener.context, ...args);
      
      if (listener.once) {
        this.off(event, listener.handler, listener.context);
      }
    }
  }

  /**
   * 移除指定事件的监听器（新增 context 参数，保证精准移除）
   */
  off<K extends keyof Events>(
    event: K,
    handler: (...args: Events[K]) => void,
    context?: any // 新增：上下文参数
  ): void {
    const eventListeners = this.listeners[event];
    if (!eventListeners) {
      return;
    }

    // 过滤时同时匹配 handler 和 context，避免移除错误的监听器
    this.listeners[event] = eventListeners.filter(
      (listener) => listener.handler !== handler || listener.context !== context
    );
  }

  // 以下方法无核心修改，仅保持完整性
  removeAllListeners<K extends keyof Events>(event: K): void {
    delete this.listeners[event];
  }

  listenerCount<K extends keyof Events>(event: K): number {
    return this.listeners[event]?.length || 0;
  }

  // 新增单例方法（匹配你代码中的 Instance() 调用方式）
  private static _instance: EventEmitter<any> | null = null;
  static Instance<T extends Record<string, any[]>>(): EventEmitter<T> {
    if (!this._instance) {
      this._instance = new EventEmitter<T>();
    }
    return this._instance as EventEmitter<T>;
  }
}

// ------------------------------
// 你的场景使用示例（完美匹配你的代码）
// ------------------------------
// class MyButtonHandler {
//   private btnName = "操作按钮";

//   leftEvent() {
//     // 此时 this 能正确指向 MyButtonHandler 实例
//     console.log(`点击左按钮，所属按钮：${this.btnName}`);
//   }

//   rightEvent() {
//     console.log(`点击右按钮，所属按钮：${this.btnName}`);
//   }

//   idleEvent() {
//     console.log(`按钮闲置，所属按钮：${this.btnName}`);
//   }

//   registerEvents() {
//     // 注册事件时传入 this 作为上下文，解决 this 指向问题
//     EventEmitter.Instance().on("leftBtn", this.leftEvent, this);
//     EventEmitter.Instance().on("rightBtn", this.rightEvent, this);
//     EventEmitter.Instance().on("idleBtn", this.idleEvent, this);
//   }
// }

// // 测试执行
// const handler = new MyButtonHandler();
// handler.registerEvents();

// // 触发事件，验证 this 指向正确
// EventEmitter.Instance().emit("leftBtn"); // 输出：点击左按钮，所属按钮：操作按钮
// EventEmitter.Instance().emit("rightBtn"); // 输出：点击右按钮，所属按钮：操作按钮