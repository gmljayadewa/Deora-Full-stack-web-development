export function csvCell(value: unknown): string {
 const raw=value==null?"":String(value); const safe=typeof value==="string"&&/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(raw)?"'"+raw:raw;
 return '"'+safe.replaceAll('"','""')+'"';
}
export function csvResponse(name:string,headers:string[],rows:unknown[][]){return new Response("\uFEFF"+[headers,...rows].map(row=>row.map(csvCell).join(",")).join("\r\n"),{headers:{"Content-Type":"text/csv; charset=utf-8","Content-Disposition":`attachment; filename="${name}.csv"`,"Cache-Control":"no-store"}});}
export function monthRange(month:string){if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))return null;const [y,m]=month.split("-").map(Number);if(y<2000||y>2100)return null;return {gte:new Date(Date.UTC(y,m-1,1)-19800000),lt:new Date(Date.UTC(y,m,1)-19800000)};}
