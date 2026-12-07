export function websiteReviewStatus(name:string,comment:string):"PENDING"|"APPROVED" {
 const text=`${name} ${comment}`;
 return /https?:|www\.|<[^>]+>|(.)\1{7,}|\b(?:fuck|shit|bitch|scam link)\b/i.test(text) ? "PENDING" : "APPROVED";
}
