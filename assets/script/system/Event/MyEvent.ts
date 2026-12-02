import { EventEmitter } from './EventEmitter';
type AppEvents = {

  onUnlockChange: [];
};


export class MyEvent{
    private static instance: MyEvent = null;
    static Instance(){
        if (!this.instance) {
            this.instance = new MyEvent();
        }
        return this.instance;
    }
    eventEmitter: EventEmitter<AppEvents>;
    constructor(){
        this.eventEmitter = new EventEmitter<AppEvents>();
    }

    on(eventName: keyof AppEvents, callback: (...args: AppEvents[keyof AppEvents]) => void, context?: any) {
        this.eventEmitter.on(eventName, callback, context);
    }

    emit(eventName: keyof AppEvents, ...args: AppEvents[keyof AppEvents]) {
        this.eventEmitter.emit(eventName, ...args);
    }

    off(eventName: keyof AppEvents, callback: (...args: AppEvents[keyof AppEvents]) => void, context?: any) {
        this.eventEmitter.off(eventName, callback, context);
    }
}

