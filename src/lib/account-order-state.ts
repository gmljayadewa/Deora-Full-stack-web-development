export function bankPaymentState(orderStatus: string, method?: string, paymentStatus?: string, slipStatus?: string) {
  if(method!=="BANK_TRANSFER") return null;
  if(orderStatus==="CANCELLED"||paymentStatus==="REFUNDED") return {kind:"closed",label:paymentStatus==="REFUNDED"?"Refunded":"Cancelled",canUpload:false} as const;
  if(paymentStatus==="PAID") return {kind:"verified",label:"Payment verified",canUpload:false} as const;
  if(slipStatus==="PENDING") return {kind:"review",label:"Under verification",canUpload:false} as const;
  const canUpload=orderStatus==="PENDING"&&["PENDING","FAILED"].includes(paymentStatus??"")&&(!slipStatus||slipStatus==="REJECTED");
  if(!canUpload) return {kind:"closed",label:"Payment upload unavailable",canUpload:false} as const;
  return slipStatus==="REJECTED" ? {kind:"rejected",label:"Slip rejected",canUpload:true} as const : {kind:"waiting",label:"Awaiting payment",canUpload:true} as const;
}
