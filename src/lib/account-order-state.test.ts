import { describe, expect, it } from "vitest";
import { bankPaymentState } from "./account-order-state";
describe("Customer account bank payment actions",()=>{
  it("allows initial upload",()=>expect(bankPaymentState("PENDING","BANK_TRANSFER","PENDING")).toMatchObject({kind:"waiting",canUpload:true}));
  it("allows retry following rejection",()=>expect(bankPaymentState("PENDING","BANK_TRANSFER","FAILED","REJECTED")).toMatchObject({kind:"rejected",canUpload:true}));
  it("locks pending receipt",()=>expect(bankPaymentState("PENDING","BANK_TRANSFER","PENDING","PENDING")).toMatchObject({kind:"review",canUpload:false}));
  it("locks verified receipt",()=>expect(bankPaymentState("CONFIRMED","BANK_TRANSFER","PAID","APPROVED")).toMatchObject({kind:"verified",canUpload:false}));
  it("locks cancelled/refunded orders",()=>{expect(bankPaymentState("CANCELLED","BANK_TRANSFER","PENDING")).toMatchObject({kind:"closed",canUpload:false});expect(bankPaymentState("PENDING","BANK_TRANSFER","REFUNDED")).toMatchObject({kind:"closed",canUpload:false});});
  it("locks shipped or otherwise ineligible orders",()=>expect(bankPaymentState("SHIPPED","BANK_TRANSFER","PENDING","REJECTED")).toMatchObject({kind:"closed",canUpload:false}));
  it("does not show slip actions for COD, card or WhatsApp",()=>{for(const method of ["CASH_ON_DELIVERY","CARD","WHATSAPP"])expect(bankPaymentState("PENDING",method,"PENDING")).toBeNull();});
});
