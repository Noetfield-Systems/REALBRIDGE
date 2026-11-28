const choices={audience:["funding","partner","investor","issuer","other"],relevance:["Highly relevant — explore further","Potentially relevant — need more evidence","Not relevant to my needs"],priority:["Specific business opportunities","Legal rights and evidence","Simple stablecoin execution","Reporting and continuing support","Partner integration / distribution","Different value proposition"]};
export function validateFeedback(x){
 if(!x||typeof x!=="object"||Array.isArray(x)||Object.keys(x).length!==3)throw Error("Invalid feedback");
 for(const [k,values] of Object.entries(choices))if(!Object.hasOwn(x,k)||!values.includes(x[k]))throw Error("Invalid feedback");
 return {audience:x.audience,relevance:x.relevance,priority:x.priority};
}
