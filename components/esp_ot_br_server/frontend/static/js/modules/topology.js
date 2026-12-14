import { apiRequest } from "../core/api.js";
import { registerActions, setText } from "../util/dom.js";

/*
Diesen Bereich würde ich unbedingt separat halten.

Du verwendest D3.js für die Darstellung der Thread-Netzwerktopologie. Das ist eine eigene größere Funktionalität.

Hierhin gehören:
- Topology_Graph
- intToHexString()
- handle_thread_networks_topology_package()
- draw_thread_topology_graph()
- ctrl_thread_network_topology()
- http_server_build_thread_network_topology()
Auch die D3-Variablen wie svg, force, link und node sollten ausschließlich innerhalb dieses Moduls verwaltet werden.
*/

// PUBLIC

export function initTopology() {
  registerActions({
    http_server_build_thread_network_topology: _onBuildThreadNetworkTopology
  });
  svg = d3.select('.d3graph')
    .append("svg")
    .attr('preserveAspectRatio', 'xMidYMid meet');
  force = d3.layout.force();
}

// PRIVATE

function _handleThreadNetworkTopology(arg) {
  let nodeInfo = null;
  let topologyInfo = null;
  if (arg === "Running" || arg === "Suspend") {

    apiRequest({
      url : '/node_information',
      async : true,
      contentType : 'application/json;charset=utf-8',
      type : 'GET',
      dataType : "json",
      data : "",
      logFailure: false,
      success : function(msg) {
        nodeInfo = msg;
        if (nodeInfo !== null && topologyInfo !== null) {
          _handleThreadNetworkTopologyPackage(nodeInfo, topologyInfo);
        }
      },
      error : function(msg) { console.log(msg) }
    })
    apiRequest({
      url : '/topology',
      async : true,
      contentType : 'application/json;charset=utf-8',
      type : 'GET',
      dataType : "json",
      data : "",
      logFailure: false,
      success : function(msg) {
        topologyInfo = msg;
        if (nodeInfo !== null && topologyInfo !== null) {
          _handleThreadNetworkTopologyPackage(nodeInfo, topologyInfo);
        }
      },
      error : function(msg) { console.log(msg) }
    })
  }
}

function _intToHexString(num, len) {
  let value = num.toString(16);

  while (value.length < len) {
    value = '0' + value;
  }
  return value;
}

class Topology_Graph {
  constructor() {
    this.graph_isReady = false;
    this.graph_info = {'nodes' : [], 'links' : []};
    this.node_detialInfo = 'Unknown';
    this.router_number = 0;
    this.detailList = {
      'ExtAddress' : {'title' : false, 'content' : true},
      'Rloc16' : {'title' : false, 'content' : true},
      'Mode' : {'title' : false, 'content' : false},
      'Connectivity' : {'title' : false, 'content' : false},
      'Route' : {'title' : false, 'content' : false},
      'LeaderData' : {'title' : false, 'content' : false},
      'NetworkData' : {'title' : false, 'content' : true},
      'IP6Address List' : {'title' : false, 'content' : true},
      'MACCounters' : {'title' : false, 'content' : false},
      'ChildTable' : {'title' : false, 'content' : false},
      'ChannelPages' : {'title' : false, 'content' : false}
    };
  }
  _updateDetailList() {
    for (const detailInfoKey in this.detailList) {
      this.detailList[detailInfoKey]['title'] = false;
    }
    for (const diagInfoKey in this.nodeDetailInfo) {
      if (diagInfoKey in this.detailList) {
        this.detailList[diagInfoKey]['title'] = true;
      }
    }
  }
}

let svg = null;
let force = null;
const triggerFlag = true;

function _handleThreadNetworkTopologyPackage(node, diag) {
  const nodeMap = {};
  let count = 0;
  let src = 0;
  const topology = new Topology_Graph();

  const diagPackage = diag["result"];
  for (const diagOfNode of diagPackage) {

    diagOfNode['RouteId'] =
        '0x' + _intToHexString(diagOfNode['Rloc16'] >> 10, 2);
    diagOfNode['Rloc16'] = '0x' + _intToHexString(diagOfNode['Rloc16'], 4);

    diagOfNode['LeaderData']['LeaderRouterId'] =
        '0x' + _intToHexString(diagOfNode['LeaderData']['LeaderRouterId'], 2);
    for (const linkNode of diagOfNode['Route']['RouteData']) {
      linkNode['RouteId'] = '0x' + _intToHexString(linkNode['RouteId'], 2);
    }
  }

  const nodeInfo = node["result"];
  for (const diagOfNode of diagPackage) {
    if ('ChildTable' in diagOfNode) {

      const rloc = parseInt(diagOfNode['Rloc16'], 16).toString(16);
      nodeMap[rloc] = count; // give id to every node

      if (diagOfNode['RouteId'] === diagOfNode['LeaderData']['LeaderRouterId']) {
        diagOfNode['Role'] = 'Leader';
      } else {
        diagOfNode['Role'] = 'Router';
      }

      topology.graph_info.nodes.push(diagOfNode);

      if (diagOfNode['Rloc16'] === nodeInfo['Rloc16']) {
        topology.node_detialInfo = diagOfNode
      }
      count = count + 1;
    }
  }
  topology.router_number = count;
  setText(document.getElementById("topology_netwotkname"),
      nodeInfo["NetworkName"]);
  setText(document.getElementById("topology_leader"),
      "0x" + nodeInfo["LeaderData"]["LeaderRouterId"].toString(16));
  setText(document.getElementById("topology_router_number"),
      count.toString());

  for (const diagOfNode of diagPackage) {
    if ('ChildTable' in diagOfNode) {
      // Link bewtwen routers
      for (const linkNode of diagOfNode['Route']['RouteData']) {
        const rloc = (parseInt(linkNode['RouteId'], 16) << 10)
                         .toString(16); // if diagOfNode has 'ChildTable' member,
                                  // diagOfNode is router
        if (rloc in nodeMap) {
          const dist = nodeMap[rloc];
          if (src < dist) {
            topology.graph_info.links.push({
              'source' : src,
              'target' : dist,
              'weight' : 1,
              'type' : 0,
              'linkInfo' : {
                'inQuality' : linkNode['LinkQualityIn'],
                'outQuality' : linkNode['LinkQualityOut']
              }
            });
          }
        }
      }

      // Link between router and child
      for (const childInfo of diagOfNode['ChildTable']) {
        const child = {};
        const rlocOfParent = parseInt(diagOfNode['Rloc16'], 16).toString(16);
        const rlocOfChild =
            (parseInt(diagOfNode['Rloc16'], 16) + childInfo['ChildId'])
                .toString(16);

        src = nodeMap[rlocOfParent];

        child['Rloc16'] = '0x' + rlocOfChild;
        child['RouteId'] = diagOfNode['RouteId'];
        nodeMap[rlocOfChild] = count;
        child['Role'] = 'Child';
        topology.graph_info.nodes.push(child);
        topology.graph_info.links.push({
          'source' : src,
          'target' : count,
          'weight' : 1,
          'type' : 1,
          'linkInfo' :
              {'Timeout' : childInfo['Timeout'], 'Mode' : childInfo['Mode']}

        });
        count = count + 1;
      }
    }
    src = src + 1;
  }

  _drawThreadTopologyGraph(topology);
}

function _drawThreadTopologyGraph(arg) {
  const topology = arg;
  svg.selectAll("*").remove();
  let scale = topology.graph_info.nodes.length;
  if (scale > 8) {
    scale = 8;
  }
  const len = 150 * Math.sqrt(scale);

  // Topology graph
  svg.attr('viewBox',
           '0, 0, ' + len.toString(10) + ', ' + (len / (3 / 2)).toString(10));

  // Legend
  svg.append('circle')
      .attr('cx', len - 20)
      .attr('cy', 10)
      .attr('r', 3)
      .style('fill', "#7e77f8")
      .style('stroke', '#484e46')
      .style('stroke-width', '0.4px');

  svg.append('circle')
      .attr("cx", len - 20)
      .attr('cy', 20)
      .attr('r', 3)
      .style('fill', '#03e2dd')
      .style('stroke', '#484e46')
      .style('stroke-width', '0.4px');

  svg.append('circle')
      .attr('cx', len - 20)
      .attr('cy', 30)
      .attr('r', 3)
      .style('fill', '#aad4b0')
      .style('stroke', '#484e46')
      .style('stroke-width', '0.4px')
      .style('stroke-dasharray', '2 1');

  svg.append('circle')
      .attr('cx', len - 50)
      .attr('cy', 10)
      .attr('r', 3)
      .style('fill', '#ffffff')
      .style('stroke', '#f39191')
      .style('stroke-width', '0.4px');

  svg.append('text')
      .attr('x', len - 15)
      .attr('y', 10)
      .text('Leader')
      .style('font-size', '4px')
      .attr('alignment-baseline', 'middle');

  svg.append('text')
      .attr('x', len - 15)
      .attr('y', 20)
      .text('Router')
      .style('font-size', '4px')
      .attr('alignment-baseline', 'middle');

  svg.append('text')
      .attr('x', len - 15)
      .attr('y', 30)
      .text('Child')
      .style('font-size', '4px')
      .attr('alignment-baseline', 'middle');

  svg.append('text')
      .attr('x', len - 45)
      .attr('y', 10)
      .text('Selected')
      .style('font-size', '4px')
      .attr('alignment-baseline', 'middle');

  // Tooltip style  for each node
  const tooltip = d3.select('body')
                .append('div')
                .attr('data-toggle', 'tooltip')
                .style('position', 'absolute')
                .style('z-index', '10')
                .style('font-size', '17px')
                .style('color', '#000000')
                .style('display', 'block')
                .text('a simple tooltip');

  const json = topology.graph_info;

  force.distance(40)
      .size([ len, len / (3 / 2) ])
      .nodes(json.nodes)
      .links(json.links)
      .start();

  const link = svg.selectAll('.link')
             .data(json.links)
             .enter()
             .append('line')
             .attr('class', 'link')
             .style('stroke', '#908484')
             // Dash line for link between child and parent
             .style('stroke-dasharray',
                    function(item) {
                      if ('Timeout' in item.linkInfo)
                        return '4 4';
                      else
                        return '0 0'
                    })
             // Line width representing link quality
             .style('stroke-width',
                    function(item) {
                      if ('inQuality' in item.linkInfo)
                        return Math.sqrt(item.linkInfo.inQuality / 2);
                      else
                        return Math.sqrt(0.5)
                    })
             // Effect of mouseover on a line
             .on('mouseover',
                 function(item) {
                   return tooltip.style('visibility', 'visible')
                       .text(item.linkInfo);
                 })
             .on('mousemove',
                 function() {
                   return tooltip.style('top', (d3.event.pageY - 10) + 'px')
                       .style('left', (d3.event.pageX + 10) + 'px');
                 })
             .on('mouseout',
                 function() { return tooltip.style('display', 'none'); });

  const node = svg.selectAll('.node')
             .data(json.nodes)
             .enter()
             .append('g')
             .attr('class', function(item) { return item.Role; })
             .call(force.drag)
             // Tooltip effect of mouseover on a node
             .on('mouseover',
                 function(item) {
                   return tooltip.style('display', 'block').text(item.Rloc16);
                 })
             .on('mousemove',
                 function() {
                   return tooltip.style('top', (d3.event.pageY - 10) + 'px')
                       .style('left', (d3.event.pageX + 10) + 'px');
                 })
             .on('mouseout',
                 function() { return tooltip.style('display', 'none'); });

  d3.selectAll('.Child')
      .append('circle')
      .attr('r', '6')
      .attr('fill', '#aad4b0')
      .style('stroke', '#484e46')
      .style('stroke-dasharray', '2 1')
      .style('stroke-width', '0.5px')
      .attr('class', function(item) { return item.Rloc16; })
      .on('mouseover',
          function(item) {
            return tooltip.style('display', 'block').text(item.Rloc16);
          })
      .on('mousemove',
          function() {
            return tooltip.style('top', (d3.event.pageY - 10) + 'px')
                .style('left', (d3.event.pageX + 10) + 'px');
          })
      .on('mouseout', function() { return tooltip.style('display', 'none'); });

  d3.selectAll('.Leader')
      .append('circle')
      .attr('r', '8')
      .attr('fill', '#7e77f8')
      .style('stroke', '#484e46')
      .style('stroke-width', '1px')
      .attr('class', function() { return 'Stroke'; })
      // Effect that node will become bigger when mouseover
      .on('mouseover',
          function(item) {
            d3.select(this).transition().attr('r', '9');
            return tooltip.style('display', 'block').text(item.Rloc16);
          })
      .on('mousemove',
          function() {
            return tooltip.style('top', (d3.event.pageY - 10) + 'px')
                .style('left', (d3.event.pageX + 10) + 'px');
          })
      .on('mouseout',
          function() {
            d3.select(this).transition().attr('r', '8');
            return tooltip.style('display', 'none');
          })
      // Effect that node will have a yellow edge when clicked
      .on('click', function(item) {
        d3.selectAll('.Stroke')
            .style('stroke', '#484e46')
            .style('stroke-width', '1px');
        d3.select(this).style('stroke', '#f39191').style('stroke-width', '1px');
        topology.nodeDetailInfo = item;
        topology._updateDetailList();
      });

  d3.selectAll('.Router')
      .append('circle')
      .attr('r', '8')
      .style('stroke', '#484e46')
      .style('stroke-width', '1px')
      .attr('fill', '#03e2dd')
      .attr('class', 'Stroke')
      .on('mouseover',
          function(item) {
            d3.select(this).transition().attr('r', '8');
            return tooltip.style('display', 'block').text(item.Rloc16);
          })
      .on('mousemove',
          function() {
            return tooltip.style('top', (d3.event.pageY - 10) + 'px')
                .style('left', (d3.event.pageX + 10) + 'px');
          })
      .on('mouseout',
          function() {
            d3.select(this).transition().attr('r', '7');
            return tooltip.style('display', 'none');
          })
      // The same effect as Leader
      .on('click', function(item) {
        d3.selectAll('.Stroke')
            .style('stroke', '#484e46')
            .style('stroke-width', '1px');
        d3.select(this).style('stroke', '#f39191').style('stroke-width', '1px');
        topology.nodeDetailInfo = item;
        topology._updateDetailList();
      });

  if (triggerFlag) {
    force.on('tick', function() {
      link.attr('x1', function(item) { return item.source.x; })
          .attr('y1', function(item) { return item.source.y; })
          .attr('x2', function(item) { return item.target.x; })
          .attr('y2', function(item) { return item.target.y; });
      node.attr(
          'transform',
          function(
              item) { return 'translate(' + item.x + ',' + item.y + ')'; });
    });
  } else {
    force.on('end', function() {
      link.attr('x1', function(item) { return item.source.x; })
          .attr('y1', function(item) { return item.source.y; })
          .attr('x2', function(item) { return item.target.x; })
          .attr('y2', function(item) { return item.target.y; });
      node.attr(
          'transform',
          function(
              item) { return 'translate(' + item.x + ',' + item.y + ')'; });
    });
  }

  topology._updateDetailList();
  topology.graph_isReady = true;
}

// DOM ACTIONS

function _onBuildThreadNetworkTopology() {
  _handleThreadNetworkTopology("Running");
  setText(document.getElementById("btn_topology"), "Reload Topology");
}
