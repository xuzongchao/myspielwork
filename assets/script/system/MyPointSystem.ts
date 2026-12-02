//开源打点sdk
import { sys } from 'cc';

export class MyPointSystem {
    private static _instance: MyPointSystem = null;
    public static get Instance(): MyPointSystem {
        if (MyPointSystem._instance === null) {
            MyPointSystem._instance = new MyPointSystem();
        }
        return MyPointSystem._instance;
    }

    private readonly FIRST_LOGIN_KEY: string = 'isFirstLogin';
    private readonly LAST_LOGIN_KEY: string = 'lastLogin';

    private countTime: number = 0;
    private readonly howLongToSend: number = 20;
    private countStep: number = 0;
    private inited: boolean = false;
    private isDestroyed: boolean = false;
    private isQuited: boolean = false;

    public allTime: number = 0;
    public isOldPlayer: boolean = true;
    public playedDays: number = 0;

    private updateTimer: number = null;

    private constructor() {}

    /**
     * 初始化系统
     */
    public Init(): void {
        if (this.inited) return;
        this.inited = true;

        const firstLoginTime = this.getLocalStorage(this.FIRST_LOGIN_KEY);
        if (!firstLoginTime) {
            this.setLocalStorage(this.FIRST_LOGIN_KEY, new Date().toISOString());
            this.isOldPlayer = false;
        }

        const firstLoginStr = this.getLocalStorage(this.FIRST_LOGIN_KEY);
        if (firstLoginStr) {
            const firstLogin = new Date(firstLoginStr);
            if (!isNaN(firstLogin.getTime())) {
                const days = this.calcDaysBetween(firstLogin, new Date());
                this.playedDays = days;
            }
        }

        this.IsActivePlayer();
        this.startUpdateTimer();
    }

    public IsActivePlayer(): void {
        const lastLogin = this.getLocalStorage(this.LAST_LOGIN_KEY);
        if (!lastLogin) {
            this.setLocalStorage(this.LAST_LOGIN_KEY, new Date().toISOString());
        } else {
            const lastLoginDate = new Date(lastLogin);
            if (!isNaN(lastLoginDate.getTime())) {
                const days = this.calcDaysBetween(lastLoginDate, new Date());
                if (days >= 1) {
                    this.setLocalStorage(this.LAST_LOGIN_KEY, new Date().toISOString());
                }
            }
        }
    }

    /**
     * 发送崩溃事件
     */
    public SendCrash(): void {
    }

    /**
     * 应用进入后台
     */
    public OnApplicationPause(pauseStatus: boolean): void {
        if (pauseStatus) {
            this.SendTime();
        }
    }

    /**
     * 应用退出
     */
    public OnApplicationQuit(): void {
        this.isQuited = true;
        if (!this.isDestroyed) {
            this.SendTime();
        }
        this.stopUpdateTimer();
    }

    /**
     * 组件销毁
     */
    public OnDestroy(): void {
        this.isDestroyed = true;
        if (!this.isQuited) {
            this.SendTime();
        }
        this.stopUpdateTimer();
    }

    /**
     * 启动更新定时器（模拟Update）
     */
    private startUpdateTimer(): void {
        if (this.updateTimer !== null) return;
        this.updateTimer = setInterval(() => {
            this.update();
        }, 1000);
    }

    /**
     * 停止更新定时器
     */
    private stopUpdateTimer(): void {
        if (this.updateTimer !== null) {
            clearInterval(this.updateTimer);
            this.updateTimer = null;
        }
    }

    /**
     * 每帧更新逻辑
     */
    private update(): void {
        const deltaTime = 1; // 每秒1次更新
        this.countTime += deltaTime;
        this.countStep += deltaTime;

        if (this.countStep >= this.howLongToSend) {
            this.countStep = 0;
            this.SendTime();
        }

        this.allTime += deltaTime;
    }

    /**
     * 发送在线时长
     */
    private SendTime(): void {
        this.countTime = 0;
    }

    /**
     * 计算两个日期之间相差的天数（忽略时间部分）
     */
    private calcDaysBetween(start: Date, end: Date): number {
        const startDay = new Date(start.getFullYear(), start.getMonth(), start.getDate());
        const endDay = new Date(end.getFullYear(), end.getMonth(), end.getDate());
        const diff = endDay.getTime() - startDay.getTime();
        return Math.floor(diff / (1000 * 60 * 60 * 24));
    }

    /**
     * 安全读取本地存储
     */
    private getLocalStorage(key: string): string {
        try {
            return sys.localStorage.getItem(key) || '';
        } catch (e) {
            console.error('读取本地存储失败', e);
            return '';
        }
    }

    /**
     * 安全写入本地存储
     */
    private setLocalStorage(key: string, value: string): void {
        try {
            sys.localStorage.setItem(key, value);
        } catch (e) {
            console.error('写入本地存储失败', e);
        }
    }
}
