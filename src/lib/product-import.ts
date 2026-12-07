import { productDetailError } from "./product-details";

export const legacyHeaders = ['product_id','name','category_id','category','price_lkr','description','ingredients','usage','image','active','sku'];
export const headers = [...legacyHeaders, 'safety_information', 'storage_instructions'];
export function parseProducts(text: string) {
  const rows: string[][] = []; let row: string[] = [], cell = '', quoted = false, closed = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i=0;i<text.length;i++) {
    const c=text[i];
    if (quoted) { if(c==='"') { if(text[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;} }else cell+=c; continue; }
    if(c===',' || c==='\n' || c==='\r'){row.push(cell);cell='';closed=false;if(c!==','){if(c==='\r'&&text[i+1]==='\n')i++;if(row.some(Boolean))rows.push(row);row=[];}continue;}
    if(closed)throw Error('Unexpected character after quoted field');
    if(c==='"'){if(cell)throw Error('Invalid quote');quoted=true;}else cell+=c;
  }
  if(quoted)throw Error('Unclosed quoted field');row.push(cell);if(row.some(Boolean))rows.push(row);
  const head=rows.shift();
  const legacy = head?.join(',') === legacyHeaders.join(',');
  if(!head||(!legacy&&head.join(',')!==headers.join(',')))throw Error('Use the exact exported CSV or template headers.');
  if(!rows.length||rows.length>100)throw Error('Import 1–100 products per batch.');
  const ids=new Set<string>(), names=new Set<string>(), skus=new Set<string>();
  return rows.map((r,i)=>{
    const fail=(m:string):never=>{throw Error(`Record ${i+2}: ${m}`);};
    if(r.length!==(legacy?legacyHeaders.length:headers.length))fail('Wrong number of columns');
    const [id,name,categoryId,,price,description,ingredients,usage,image,active,rawSku,safetyInformation,storageInstructions]=r.map(s=>s.trim());
    const sku=rawSku.toUpperCase();
    if(id && !/^DEO-(CAP|NUT|SPC|TEA|OTH)-[0-9]{3,}$/.test(sku))fail("Existing products require their original SKU");
    if(!id && sku)fail("New products must have blank product ID and SKU");
    if(sku && skus.has(sku))fail("Duplicate SKU");if(sku)skus.add(sku);
    if(!name||name.length>200||!categoryId||categoryId.length>200||id.length>200)fail('Invalid name or ID');
    if(!/^\d{1,8}(\.\d{1,2})?$/.test(price)||Number(price)<=0)fail('Invalid price');
    if(!/^(true|false)$/i.test(active))fail('Active must be TRUE or FALSE');
    const detailError = productDetailError({description,ingredients,usage,safetyInformation,storageInstructions});
    if(detailError)fail(detailError);
    if(image && (image.length>2048 || !(/^\/(?!\/)[a-zA-Z0-9_./% -]+$/.test(image)||/^https:\/\/[^\s]+$/.test(image))))fail('Invalid image path or HTTPS URL');
    if(id&&ids.has(id))fail('Duplicate product ID');if(id)ids.add(id);
    const key=categoryId+'\0'+name.toLowerCase();if(names.has(key))fail('Duplicate product name in category');names.add(key);
    return {id,sku,data:{name,categoryId,price,description:description||null,ingredients,usage,...(!legacy?{safetyInformation:safetyInformation||null,storageInstructions:storageInstructions||null}:{}),image:image||null,isActive:active.toLowerCase()==='true'}};
  });
}

// Validate identity before preview or any catalogue writes.
export function validateProductImportRows(
  rows: ReturnType<typeof parseProducts>,
  existing: {id:string;sku:string|null;name:string;categoryId:string}[],
  categories: {id:string;name:string}[],
  mode: string,
) {
   const valid=new Set(categories.map(c=>c.id));
   const supported=new Set(categories.filter(c=>["capsules", "nutrition", "kitchen essentials", "tea", "others"].includes(c.name.trim().toLowerCase())).map(c=>c.id));
   for(const r of rows){
    if(!valid.has(r.data.categoryId))throw Error(`Unknown category: ${r.data.categoryId}`);
    if((r.id&&mode==='add')||(!r.id&&mode==='update'))throw Error('Row does not match selected mode');
    if(r.id){
     const product=existing.find(p=>p.id===r.id);
     if(!product)throw Error(`Unknown product: ${r.id}`);
     if(product.sku!==r.sku)throw Error(`Row SKU does not match product ID: ${r.id}`);
     if(product.categoryId!==r.data.categoryId)throw Error(`Row category cannot be changed: ${r.sku}`);
    }else if(!supported.has(r.data.categoryId))throw Error('Unknown SKU category');
    if(existing.some(p=>p.id!==r.id&&p.categoryId===r.data.categoryId&&p.name.toLowerCase()===r.data.name.toLowerCase()))throw Error(`Duplicate product: ${r.data.name}`);
   }
}
