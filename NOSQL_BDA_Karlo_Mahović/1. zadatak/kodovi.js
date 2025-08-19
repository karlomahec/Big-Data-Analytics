/*
Za spajanje na MongoDB bazu podataka koristio sam ekstenziju unutar Visual Studio Code-a za MongoDB
Unutar Visual Studio Code-a, uz pomoć ekstenzije, imam mogućnost direktnog povezivanja na MongoDB server
te pokretanja skripti
*/

use('NOSQL');

const collection = db["Dataset_ESHOP"];

/*
Podjela varijabli na kategoričke i kontinuirane izrađena je na sljedeći način:
kategoričke varijable: year, month, day, country, page 1 (main category), page 2 (clothing model), colour, location, model photography, price 2, page
sve navedene varijable imaju fiksan broj kategorija, te se stoga definiraju kao kategoričke varijable

kontinuirane varijable: order, session ID, price
navedene varijable imaju mogućnost sadržavati bilo koju vrijednost, te se stoga smatraju kontuiranim varijablama
*/

const kategorickeVarijable = ["year","month","day","country","page 1 (main category)","page 2 (clothing model)","colour","location","model photography","price 2","page"]
const kontinuiraneVarijable =["order","session ID","price"]

//1. zadatak---------------------------------------------------------------------------


//zamjena nedostajućih vrijednosti koje pripadaju kategoričkim varijablama sa "empty"
for (var item of kategorickeVarijable){
    collection.updateMany({
        [item]: null
    },
    {
        $set: {
            [item]: "empty"
        }
    }
);
};

//zamjena nedostajućih vrijednosti koje pripadaju kontuiranim varijablama sa -1
for (var item of kontinuiraneVarijable){
    collection.updateMany({
        [item]: null
    },
    {
        $set: {
            [item]: -1
        }
    }
);
};

//2. zadatak---------------------------------------------------------------------------

/*
Za 2. zadatak potrebno je svakoj kontuiranoj varijabli izračunati srednju vrijednost ($avg),
standardnu devijaciju ($stdDevSamp) te kreirati novi dokument "statistika_ESHOP".
Uz pomoć match i modifikatora $ne, isključit ćemo sve missing vrijednosti
*/ 

if(db["Statistika_ESHOP"]){
    db["Statistika_ESHOP"].drop();
}

db.createCollection("Statistika_ESHOP",{autoIndexId: true, size: 1000 })

for(var item of kontinuiraneVarijable){
    var result = collection.aggregate(
        [
            {
				$match: { item: { $ne: "-1" }}
			},
            {
				$group: {
					_id: new ObjectId(),
					srednja_vrijednost: { $avg: "$" + item },
					standardna_devijacija: { $stdDevSamp: "$" + item },
					broj_non_missing_element: { $sum: 1 }
				}
			}
        ]
    ).toArray();

    for(var i = 0; i < result.length; i++)
		result[i]["varijabla"] = item;

    db["Statistika_ESHOP"].insertMany(result);
}

//3. zadatak---------------------------------------------------------------------------

/*
Za 3. zadatak potrebno je izračunati frekvenciju pojavljivana različitih vrijednosti za sve 
kategoričke varijable koristeći $inc modifikator. Zatim je potrebno pojavnosti spremiti u novi
dokument "frekvencija_ESHOP"
*/

var pojavnost =[];

if(db["frekvencija_ESHOP"]){
    db["frekvencija_ESHOP"].drop();
}

db.createCollection("frekvencija_ESHOP",{autoIndexId: true, size: 1000 })

for (var k = 0;k<kategorickeVarijable.length; k++){
    db["frekvencija_ESHOP"].insertOne({"varijabla":kategorickeVarijable[k],"pojavnost":[]})

    pojavnost = collection.distinct(kategorickeVarijable[k]);

    for(var item in pojavnost){
        db["frekvencija_ESHOP"].updateMany({
            "varijabla":kategorickeVarijable[k]
        },
            {
                $push: {"pojavnost":{"atribut":pojavnost[item],"broj":NumberLong("0")}}
            }
    );
    item++;
    }

    collection.find().forEach(function (column){
        for(var i in column){
            if(i == kategorickeVarijable[k]){
                db["frekvencija_ESHOP"].updateMany({
                    "varijabla":i,
                    "pojavnost.atribut":column[i]
                },
                    {
                        "$inc":{"pojavnost.$.broj":1}
                    }
            );
            }
        }
    });
}

//4. zadatak---------------------------------------------------------------------------

/*
Za 4. zadatak potrebno je kreirati dokument "statistika1_ESHOP" gdje ćemo spremiti sve kontuirane
vrijednosti čiji elementi imaju vrijednost manje od srednje vrijednosti, te kreirati "statistika2_ESHOP"
gdje ćemo spremiti sve elemente kontuiranih vrijednosti koje su iznad srednje vrijednosti
*/

if(db["statistika1_ESHOP"]){
    db["statistika1_ESHOP"].drop();
}

if(db["statistika2_ESHOP"]){
    db["statistika2_ESHOP"].drop();
}

db.createCollection("statistika1_ESHOP",{});
db.createCollection("statistika2_ESHOP",{});

let allManji = []; 
let allVeci = []

for (var i = 0; i < kontinuiraneVarijable.length; i++) {
    var b = kontinuiraneVarijable[i];
    var matcher = {};
    var objekt = db["Statistika_ESHOP"].findOne({ "varijabla": b });
    var sv = objekt.srednja_vrijednost;
    matcher[kontinuiraneVarijable[i]] = { $lte: sv };

    var manji = collection.aggregate([
        {
            $match: matcher
        },
        {
            $group: { _id: i, [b]: { $push: "$" + kontinuiraneVarijable[i] } }
        }
    ]).toArray();

    if (manji.length > 0) {
        allManji = allManji.concat(manji);
    }

    matcher[kontinuiraneVarijable[i]] = { $gt: sv };

    var veci = collection.aggregate([
        {
            $match: matcher
        },
        {
            $group: { _id: i, [b]: { $push: "$" + kontinuiraneVarijable[i] } }
        }
    ]).toArray();

    if (veci.length > 0) {
       allVeci = allVeci.concat(veci);
    }
}

if (allManji.length > 0) {
    db["statistika1_ESHOP"].insertMany(allManji);
}

if (allVeci.length > 0) {
    db["statistika2_ESHOP"].insertMany(allVeci);
}

//5. zadatak---------------------------------------------------------------------------

/*
Za 5. zadatak kreirati ćemo dokument "embedded_ESHOP" gdje ćemo inicijalno kopirati osnovni
dataset, te "embeddati" (uključiti podatke umjesto korištenja relacija između kolekcija) vrijednosti
iz "frekvencija_ESHOP" dokumenta
*/

if(db["embedded_ESHOP"]){
    db["embedded_ESHOP"].drop();
}

db.createCollection("embedded_ESHOP",{})



var doc_items = collection.find().toArray();

db["embedded_ESHOP"].insertMany(doc_items);



var emb_items = db["frekvencija_ESHOP"].find().toArray();

for(var doc_item of doc_items){
    for(var emb_item of emb_items){
        doc_item[emb_item["varijabla"]+ "_pojavnost"] = emb_item["pojavnost"];

        db["embedded_ESHOP"].updateOne(
            {
                _id:doc_item["_id"]
            },
            {
                $set: doc_item,
            },
            {
                upsert: true
            },
        )
    }
}

//6. zadatak---------------------------------------------------------------------------

/*
Na isti način kako je rješen i prošli zadatak, za 6. zadatak kreirati ćemo dokument "embedded2_ESHOP" te u
njega inicijalno spremiti vrijednosti osnovnog dokumenta i embeddati vrijednosti dokumenta
"Statistika_ESHOP"
*/ 

if(db["embedded2_ESHOP"]){
    db["embedded2_ESHOP"].drop();
}

var doc_items = collection.find().toArray();

db.createCollection("embedded2_ESHOP",{})
var emb_items = db["Statistika_ESHOP"].find().toArray();

for(var doc_item of doc_items){
    for(var emb_item of emb_items){

        var stat = {
            "srednja_vrijednost": emb_item["srednja_vrijednost"],
            "standardna_devijacija": emb_item["standardna_devijacija"],
            "broj_non_missing_elemenata": emb_item["broj_non_missing_elemenata"]
        }

        doc_item[emb_item["varijabla"]+ "_stat"] = [stat];

        db["embedded2_ESHOP"].updateOne(
            {
                _id:doc_item["_id"]
            },
            {
                $set: doc_item,
            },
            {
                upsert: true
            },
        );
    }
}


//7. zadatak---------------------------------------------------------------------------

/*
Za 7. zadatak, iskoristiti ćemo vrijednosti dokumenta "embedded2_ESHOP" te uz pomoć $set 
modifikatora izvući sve vrijednosti čija je standardna devijacija 10% veća od srednje vrijednosti
*/

var emb2_items = db["embedded2_ESHOP"].find().toArray();

for(var emb2_item of emb2_items){
    for(var kon_varijabla of kontinuiraneVarijable){
        var counter;
        var srednja_v = emb2_item[kon_varijabla+"_stat"]["srednja_vrijednost"];
        var standardna_d = emb2_item[kon_varijabla+"_stat"]["standarnda_devijacija"];

        if(standardna_d === 0){
            counter++;
            console.log(counter);
            continue;
        }

        var result = Math.round(((standardna_d /srednja_v))*100);

        if(result >10){
            emb2_item[kon_varijabla + "_stat"]["sd_>_sv_u_%"] =result;

            db["embedded2_ESHOP"].updateOne(
                {
                    "_id":emb2_item ["_id"]
                },
                {
                    $set:{[emb2_item[kon_varijabla+"_stat"]]:emb2_item}
                },
                {
                    upsert:true
                }
            )
        }
    }
}

//8. zadatak---------------------------------------------------------------------------

/*
za 8. zadatak kreirati ćemo složeni indeks na originalnoj tablici koji pretražuje sve zapise 
gdje je vrijednost "Price" stupca 48 te sortira rezultate prema "Price" i "Price 2" u rastućem poretku
*/

const indexName = "slozeni_index";
const indexes = db.Podaci.getIndexes();
const indexExists = indexes.some(index => index.name === indexName);

if (indexExists) {
    db.Podaci.dropIndex(indexName);
}

collection.createIndex(
    {
        "price": 1,
        "price 2": 1
    },
    {name:indexName}
);

collection.find(
    {"price": 48}
).sort({
    "price":1,
    "price 2":1
})