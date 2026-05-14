const positions = {};
const graph = {};
const roads = [];
const mapWidth = 900;
const mapHeight = 550;

let minLat = Infinity;
let maxLat = -Infinity;
let minLon = Infinity;
let maxLon = -Infinity;

async function loadMap(){
    console.log("Loading map...");
    const response = await fetch('map.osm');
    const xmlText = await response.text();

    const parser = new DOMParser();

    const xml = parser.parseFromString(xmlText, 'text/xml');

    parseNodes(xml);
    parseWays(xml);
    drawRoads();

    console.log("Map loaded");
}

function parseNodes(xml){
    const nodeElements = xml.getElementsByTagName('node');

    for(let node of nodeElements){
        const id = node.getAttribute('id');
        
        const lat = parseFloat(node.getAttribute('lat'));

        const lon = parseFloat(node.getAttribute('lon'));

        positions[id] = {lat, lon};

        if(lat < minLat) minLat = lat;
        if(lat > maxLat) maxLat = lat;

        if(lon < minLon) minLon = lon;
        if(lon > maxLon) maxLon = lon;
    }

    console.log("Nodes parsed");
}

function parseWays(xml){
    const ways = xml.getElementsByTagName('way');

    for(let way of ways){
        const tags = way.getElementsByTagName('tag');

        let isHighway = false;
        let roadType = "small";

        for(let tag of tags){
            const k = tag.getAttribute('k');

            const v = tag.getAttribute('v');

            if (k === 'highway'){
                isHighway = true;

                if (v === 'primary' || v === 'secondary' || v === 'trunk'){
                    roadType = "main";
                }
            }
        }

        if (!isHighway) continue;

        const nds = way.getElementsByTagName('nd');

        for(let i = 0; i < nds.length - 1; i++){

            const from = nds[i].getAttribute('ref');

            const to = nds[i+1].getAttribute('ref');

            if (!positions[from] || !positions[to]) continue;

            const weight = calculateDistance(positions[from],positions[to]);

            if (!graph[from]){
                graph[from] = [];
            }

            if (!graph[to]){
                graph[to] = [];
            }

            graph[from].push({node: to, weight});

            graph[to].push({node: from, weight});

            roads.push({from, to,type: roadType});
        }
    }

    console.log("Ways parsed");
}

function calculateDistance(a,b){

    const dx = a.lat - b.lat;

    const dy = a.lon - b.lon;

    return (Math.sqrt(dx*dx + dy*dy) * 100000);
}


function convertToPixel(lat, lon){
    const zoom = 1.9;

    let x = ((lon - minLon) / (maxLon - minLon)) * mapWidth;

    let y = ((maxLat - lat) / (maxLat - minLat)) * mapHeight;

    const centerX = mapWidth / 2;
    const centerY = mapHeight / 2;

    x = centerX + (x - centerX) * zoom + 350;
    y = centerY + (y - centerY) * zoom - 190;

    return {x,y};
}

function drawRoads(){

    const svg = document.getElementById('roadSVG');

    for(let road of roads){
        const fromPos = positions[road.from];

        const toPos = positions[road.to];

        if(!fromPos || !toPos) continue;

        const start = convertToPixel(fromPos.lat,fromPos.lon);

        const end = convertToPixel(toPos.lat,toPos.lon);

        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');

        line.setAttribute('x1', start.x);

        line.setAttribute('y1', start.y);

        line.setAttribute('x2', end.x);

        line.setAttribute('y2', end.y);

        if(road.type === "main"){
            line.setAttribute('class', 'main-road');
        }

        else{
            line.setAttribute('class', 'road');
        }

        svg.appendChild(line);
    }

    console.log("Roads drawn");
}

function hashString(str){
    let hash = 0;

    for(let i = 0; i < str.length; i++){
        hash += str.charCodeAt(i);
    }

    return hash;
}

function getRandomNode(seed){
    const allNodes = Object.keys(graph);

    return allNodes[seed % allNodes.length];
}

function dijkstra(start,end){
    const distances = {};

    const previous = {};

    const visited = new Set();

    const totalNodes = Object.keys(graph).length;

    for(let node in graph){
        distances[node] = Infinity;
    }

    distances[start] = 0;

    while(visited.size < totalNodes){
        let closestNode = null;

        for (let node in distances){

            if (!visited.has(node)){

                if (closestNode === null || distances[node] < distances[closestNode]){
                    closestNode = node;
                }
            }
        }

        if(closestNode === null) break;

        if(distances[closestNode] === Infinity) break;

        visited.add(closestNode);

        if(closestNode === end) break;

        for(let neighbor of graph[closestNode]){

            if(visited.has(neighbor.node)) continue;

            const newDistance = distances[closestNode] + neighbor.weight;

            if(newDistance < distances[neighbor.node]){
                distances[neighbor.node] = newDistance;

                previous[neighbor.node] = closestNode;
            }
        }
    }

    const path = [];

    let current = end;

    while(current){
        path.unshift(current);

        current = previous[current];
    }

    return{distance: distances[end], path};
}


function drawPath(path){
    const svg = document.getElementById('pathSVG');

    svg.innerHTML = '';

    for(let i = 0; i < path.length - 1; i++){
        const fromPos = positions[path[i]];

        const toPos = positions[path[i+1]];

        if(!fromPos || !toPos) continue;

        const start =
            convertToPixel(
                fromPos.lat,
                fromPos.lon
            );

        const end =
            convertToPixel(
                toPos.lat,
                toPos.lon
            );

        const line =
            document.createElementNS(
                'http://www.w3.org/2000/svg',
                'line'
            );

        line.setAttribute('x1', start.x);

        line.setAttribute('y1', start.y);

        line.setAttribute('x2', end.x);

        line.setAttribute('y2', end.y);

        line.setAttribute(
            'class',
            'path-line'
        );

        svg.appendChild(line);
    }
}

function drawCompletedPath(path, currentIndex){

    const svg =
        document.getElementById('pathSVG');

    for(let i = 0; i < currentIndex; i++){

        const fromPos =
            positions[path[i]];

        const toPos =
            positions[path[i+1]];

        if(!fromPos || !toPos) continue;

        const start = convertToPixel(fromPos.lat, fromPos.lon);

        const end = convertToPixel(toPos.lat, toPos.lon);

        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');

        line.setAttribute('x1', start.x);

        line.setAttribute('y1', start.y);

        line.setAttribute('x2', end.x);

        line.setAttribute('y2', end.y);

        line.setAttribute('class', 'completed-path-line');

        svg.appendChild(line);
    }
}

function drawRemainingPath(path, startIndex){
    const svg = document.getElementById('pathSVG');

    for(let i = startIndex; i < path.length - 1; i++){
        const fromPos = positions[path[i]];

        const toPos = positions[path[i+1]];

        if(!fromPos || !toPos) continue;

        const start = convertToPixel(fromPos.lat, fromPos.lon);

        const end = convertToPixel(toPos.lat, toPos.lon);

        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');

        line.setAttribute('x1', start.x);

        line.setAttribute('y1', start.y);

        line.setAttribute('x2', end.x);

        line.setAttribute('y2', end.y);

        line.setAttribute('class', 'remaining-path-line');

        svg.appendChild(line);
    }
}

function clampPosition(value, min, max){
    return Math.max(min,Math.min(value, max));
}

function placeIcons(path){
    const storeIcon = document.getElementById('storeIcon');

    const houseIcon = document.getElementById('houseIcon');

    const driverIcon = document.getElementById('driverIcon');

    const startNode = path[0];

    const endNode = path[path.length - 1];

    const driverIndex = Math.floor(path.length * 0.35);
    const driverNode = path[driverIndex];

    const startPixel = convertToPixel(positions[startNode].lat, positions[startNode].lon);

    const endPixel = convertToPixel(positions[endNode].lat, positions[endNode].lon);

    const driverPixel = convertToPixel(positions[driverNode].lat, positions[driverNode].lon);

    startPixel.x = clampPosition(startPixel.x, 20, mapWidth - 40);

    startPixel.y = clampPosition(startPixel.y, 20, mapHeight - 40);

    endPixel.x = clampPosition(endPixel.x, 20, mapWidth - 40);

    endPixel.y = clampPosition(endPixel.y, 20, mapHeight - 40);

    driverPixel.x = clampPosition(driverPixel.x, 20, mapWidth - 40);

    driverPixel.y = clampPosition(driverPixel.y, 20, mapHeight - 40);

    storeIcon.style.left = (startPixel.x) + 'px';

    storeIcon.style.top = (startPixel.y) + 'px';

    houseIcon.style.left = (endPixel.x) + 'px';

    houseIcon.style.top = (endPixel.y) + 'px';

    driverIcon.style.left = (driverPixel.x) + 'px';

    driverIcon.style.top = (driverPixel.y-6) + 'px';

    drawCompletedPath(path,driverIndex);

    drawRemainingPath(path,driverIndex);
}

async function trackPackage(){
    const resi = document.getElementById('resiInput').value;

    if(resi.trim() === ''){
        alert("Input tracking number");

        return;
    }

    document.getElementById('infoBox').style.display = 'block';

    document.getElementById('mapContainer').style.display = 'block';

    document.getElementById('storeIcon').style.display = 'block';

    document.getElementById('houseIcon').style.display = 'block';

    document.getElementById('driverIcon').style.display = 'block';

    document.getElementById('pathSVG').innerHTML = '';

    const hash = hashString(resi);

    const start = getRandomNode(hash);

    const end = getRandomNode(hash * 7);

    const result = dijkstra(start,end);

    placeIcons(result.path);

    const vehicleSpeed = Math.floor(Math.random() * 11) + 30;

    const distance = result.distance;

    const distanceKm = (distance / 1000).toFixed(1);

    const eta = Math.ceil(((distance / 1000) / vehicleSpeed) * 60);
    
    document.getElementById('distanceText').innerText = distanceKm + ' Km';

    document.getElementById('etaText').innerText = eta + ' minutes';
}

loadMap();
