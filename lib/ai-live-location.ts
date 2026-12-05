import type { WeatherLocation } from "./ai-weather";
export type LiveLocationState = { status: "off" | "loading" | "ok" | "denied" | "unavailable" | "paused" | "unsupported"; latitude?: number; longitude?: number; updatedAt?: number };
const OFF: LiveLocationState = { status: "off" };
class AILiveLocation {
  private value = OFF;
  private listeners = new Set<() => void>();
  private watch: number | null = null;
  private users = 0;
  private enabled = false;
  private manualOff = false;
  private generation = 0;
  snapshot = () => this.value;
  serverSnapshot = () => OFF;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private publish(value: LiveLocationState) { this.value = value; this.listeners.forEach(fn => fn()); }
  private clear() { this.generation++; if (this.watch !== null) navigator.geolocation?.clearWatch(this.watch); this.watch = null; }
  private visibility = () => { if (document.hidden) { this.clear(); this.publish({status:"paused"}); } else if (this.enabled) this.start(); };
  mount() {
    this.users++;
    if (this.users === 1) {
      document.addEventListener("visibilitychange",this.visibility);
      if(this.enabled && !this.manualOff)this.start();
      if (!this.manualOff && navigator.permissions) void navigator.permissions.query({name:"geolocation"}).then(permission=>{ if(this.users && permission.state==="granted" && !this.manualOff) this.enable(); }).catch(()=>{});
    }
    return () => { this.users--; if (!this.users) { this.clear(); this.publish(OFF); document.removeEventListener("visibilitychange",this.visibility); } };
  }
  enable = () => { this.manualOff=false;this.enabled=true;if(this.value.status==="unavailable")this.clear();this.start(); };
  disable = () => { this.manualOff=true;this.enabled=false;this.clear();this.publish(OFF); };
  private start() {
    if (!this.users || this.watch!==null) return;
    if (!window.isSecureContext || !navigator.geolocation) { this.publish({status:"unsupported"});return; }
    if (document.hidden) { this.publish({status:"paused"});return; }
    const token=++this.generation;
    this.publish({status:"loading"});
    try {
      this.watch=navigator.geolocation.watchPosition(position=>{
        if(token!==this.generation || !this.enabled || !this.users)return;
        this.publish({status:"ok",latitude:Math.round(position.coords.latitude*100)/100,longitude:Math.round(position.coords.longitude*100)/100,updatedAt:Date.now()});
      },error=>{
        if(token!==this.generation)return;
        this.publish({status:error.code===1?"denied":"unavailable"});
        if(error.code===1){this.clear();this.enabled=false;}
      },{enableHighAccuracy:false,maximumAge:30000,timeout:15000});
    } catch { this.publish({status:"unavailable"}); }
  }
  current(): (WeatherLocation & {updatedAt?:number}) | undefined {
    if(this.value.status==="ok" && this.value.updatedAt && Date.now()-this.value.updatedAt<300000) return {status:"ok",latitude:this.value.latitude!,longitude:this.value.longitude!,updatedAt:this.value.updatedAt};
    return undefined;
  }
  async request(): Promise<WeatherLocation> {
    const ready=this.current();if(ready)return ready;
    if(this.manualOff || this.value.status==="denied")return {status:"denied"};
    if(!window.isSecureContext || !navigator.geolocation)return {status:"unsupported"};
    if(!this.users)return {status:"unavailable"};
    this.enable();
    return new Promise(resolve=>{
      const finish=(result:WeatherLocation)=>{clearTimeout(timer);unsubscribe();resolve(result);};
      const timer=setTimeout(()=>finish({status:"timeout"}),10000);
      const check=()=>{const fix=this.current();if(fix)finish(fix);else if(["denied","unsupported","unavailable","off","paused"].includes(this.value.status))finish({status:this.value.status==="denied"?"denied":"unavailable"});};
      const unsubscribe=this.subscribe(check);check();
    });
  }
}
export const aiLiveLocation = new AILiveLocation();
export function isLocationQuestion(text:string) { return /나\s*(?:지금\s*)?어디|내가\s*(?:지금\s*)?어디|가까운\s*(?:카페|식당|약국|병원)|내\s*(?:위치|주변|근처)|현재\s*위치|여기(?:가|는|서|에서|근처)|이\s*근처|주변(?:의|에|에서)?\s*(?:맛집|식당|카페|병원|약국|편의점|관광|공원)|근처\s*(?:맛집|식당|카페|병원|약국|편의점|관광|공원)/.test(text); }

export function requestsLocationOff(text:string) { return /위치.*(?:꺼|끄|중지|쓰지\s*마|사용하지\s*마|추적하지\s*마|공유하지\s*마)/.test(text); }
