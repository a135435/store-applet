const MapsModules = import.meta.glob('./*.map.ts',{ eager: true })
const MapsObject = {}
Object.values(MapsModules).forEach((modules)=>{
  for(let key in modules as object){
    Object.assign(MapsObject,modules[key])
  }
})


export const routesMap = MapsObject
