import { io } from "socket.io-client";
const configuredApi = import.meta.env.VITE_API_URL;
export const API = configuredApi
  || (import.meta.env.DEV
    ? `${window.location.protocol}//${window.location.hostname}:4000`
    : window.location.origin);
export const socket = io(API,{autoConnect:true});
export async function request(path, options={}) {
  const token=localStorage.getItem("demnay_token");
  const headers={"Content-Type":"application/json",...(options.headers||{})};
  if(token) headers.Authorization=`Bearer ${token}`;
  const res=await fetch(`${API}${path}`,{...options,headers,cache:"no-store"});
  const type=res.headers.get("content-type")||"";
  if(!res.ok){const data=type.includes("json")?await res.json():{error:"Có lỗi xảy ra"};throw new Error(data.error||"Yêu cầu thất bại");}
  return type.includes("json")?res.json():res;
}