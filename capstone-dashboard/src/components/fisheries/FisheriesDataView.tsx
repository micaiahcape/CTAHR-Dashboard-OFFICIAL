import { useState, useEffect, useMemo } from "react";
import dynamic from "next/dynamic";
import { FisheriesDataRow, FisheryFilterSettings } from "./FisheriesDashboard2";
import { DataViewProps } from "../dashboard/DashboardTemplate";
import styles from "@/components/fisheries/fisheriesDataView.module.css"
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, BarElement, LineElement, ArcElement, Title, Tooltip, Legend, LineController, BarController, PieController } from 'chart.js'
import { TreemapController, TreemapElement } from "chartjs-chart-treemap";
import { Chart, Doughnut } from 'react-chartjs-2'
// const LineChart = dynamic(() => import("../shared/LineChart"), { ssr: false });

ChartJS.register(CategoryScale, LinearScale, BarElement, PointElement, LineElement, ArcElement, Title, Tooltip, Legend, LineController, BarController, TreemapController, PieController, TreemapElement)

// format currency
const formatCurrency = (value: number) =>
    new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
    }).format(value);

export default function FisheriesDataView ({
    selectedArea,
    currentFilter,
    inputRows,
    aggByLocation,
}: DataViewProps<FisheriesDataRow, FisheryFilterSettings>) {

    const [yrMovingAvg, setYrMovingAvg] = useState<number>(0)
    const [breakdownType, setBreakdownType] = useState<"pie"|"tree"|"raw">("pie")

    if (selectedArea == "") {
        return (<p>Select an area pls</p>)
    }

    /* ==================== BEGIN: LINE/BAR CHART ==================== */

    const sortedTotals = useMemo(() => {
        const sortableArray: any = []
        const sortedObject: Record<string, any> = {}

        Object.keys(aggByLocation).forEach((key) => {
            const newObject = {location: key, ...aggByLocation[key]}
            sortableArray.push(newObject)
        })

        // sort in descending order
        const sortedArray = sortableArray.toSorted((a: Record<string, any>, b: Record<string, any>) => b.exchange_value - a.exchange_value)

        sortedArray.forEach((item: any, index: number) => {
            item.rank = index + 1;
            const {location, ...rest} = item
            sortedObject[location] = rest
        })

        return sortedObject
    }, [currentFilter])

    const filteredRows = useMemo(() => {
        return inputRows.filter((row) => {
            return (
                (currentFilter.startYear === null || row.year >= currentFilter.startYear) &&
                (currentFilter.endYear === null || row.year <= currentFilter.endYear) &&
                (currentFilter.species === "All Species" || row.species_group === currentFilter.species) &&
                (currentFilter.ecosystem === "All Ecosystems" || row.ecosystem_type === currentFilter.ecosystem) &&
                (row.area_name === selectedArea)
            )
        })
    }, [selectedArea, currentFilter])

    const trendsForLocation = useMemo(() => {
        const year_list = [...new Set(inputRows.map((d) => d.year))].sort((a, b) => a - b)
        const filteredRows = inputRows.filter((row) => {
            return (
                // we disregard filtering out the year because we would use the entire range of years to calculate 3-yr, 5-yr, and 10-yr moving averages.
                (currentFilter.species === "All Species" || row.species_group === currentFilter.species) &&
                (currentFilter.ecosystem === "All Ecosystems" || row.ecosystem_type === currentFilter.ecosystem) &&
                (row.area_name === selectedArea)
            )
        })

        const byYear: Record<string, number> = {};
        filteredRows.forEach((row) => {
            if (!byYear[String(row.year)]) {
                byYear[String(row.year)] = row.exchange_value
            } else {
                byYear[String(row.year)] += row.exchange_value
            }
        });
        
        const totals: Array<number|null> = []
        // some years may be skipped because they don't have values. Fill them in with null.
        for (let yr = year_list[0]; yr <= year_list[year_list.length - 1]; yr++) {
            if (byYear[String(yr)] !== 0 && !byYear[String(yr)]) {
                totals.push(null)
            } else {
                totals.push(byYear[String(yr)])
            }
        }

        return ({
            years: year_list,
            byYear: totals,
        })

    }, [selectedArea])

    const getXYearMovingAverage = (numYears: number, totals: Array<number|null>) => {
        let movingTotal = 0;
        let nonNullValuesInSlidingWindow = 0;
        const movingYearArray = []
        for (let i = 0; i < totals.length; i++) {
            if (totals[i] !== null) {
                nonNullValuesInSlidingWindow += 1
                movingTotal += Number(totals[i])
            }

            if (i < numYears - 1) {
                movingYearArray.push(null)
            } else { 
                if (i >= numYears && totals[i - numYears] !== null) {
                    nonNullValuesInSlidingWindow -= 1
                    movingTotal -= Number(totals[i - numYears])
                }
                if (nonNullValuesInSlidingWindow == 0) {
                    movingYearArray.push(null)
                } else {
                    movingYearArray.push(movingTotal / nonNullValuesInSlidingWindow)
                }
            }
        }
        return movingYearArray
    }

    const labels = trendsForLocation.years

    const trendDataForChartJS = {
        labels,
        datasets: [
            {
                type: 'bar' as const,
                label: 'Total Exchange Value (yearly)',
                data: trendsForLocation.byYear,
                backgroundColor: '#d94801',
                hoverBorderColor: "white",
                hoverBorderWidth: 3,
                order: 1
            }
        ]
    }

    if (yrMovingAvg > 0) trendDataForChartJS.datasets.push({
        type: 'line' as const,
        label: `${yrMovingAvg}-year moving avg`,
        data: getXYearMovingAverage(yrMovingAvg, trendsForLocation.byYear),
        backgroundColor: 'white',
        borderColor: 'white',
        order: 0,
        tension: 0.5,
    })

    const chartOption = {
        responsive: true,
        interaction: {
            mode: 'index',     // Triggers strictly when hovering over a point (use 'index' for vertical slice)
            intersect: false,   // Requires the cursor to actually touch the point
        },

        plugins: {
            tooltip: {
                enabled: true,   // Explicitly ensure tooltips are enabled
            },
        },
    };

    /* ==================== END: LINE/BAR CHART ==================== */

    /* ==================== BEGIN: TREE/PIE CHART ==================== */

    interface TreeMapEntry {
        ecosystem: string,
        species: string,
        total: number,
    }

    const treeMapValues: TreeMapEntry[] = useMemo(() => {
        // this only runs if no filters on the rows are applied.
        const species_list = [...new Set(inputRows.map((r) => r.species_group))].sort()
        const ecosystem_list = [...new Set(inputRows.map((r) => r.ecosystem_type))].sort()

        const combination_total: Record<string, number> = {}

        filteredRows.forEach((row) => {
            const keyCombination = `${row.ecosystem_type}_${row.species_group}`
            if (!combination_total[keyCombination]) {
                combination_total[keyCombination] = row.exchange_value
            } else {
                combination_total[keyCombination] += row.exchange_value
            }
        })

        const arrayForTreeMap: TreeMapEntry[] = []

        Object.keys(combination_total).forEach((key) => {
            arrayForTreeMap.push({
                ecosystem: key.split("_")[0],
                species: key.split("_")[1],
                total: combination_total[key],
            })
        })

        return arrayForTreeMap
    }, [selectedArea, currentFilter])

    console.log(treeMapValues)

    // process pie chart data from the tree map data.

    const pie_species_values: Record<string, number> = {}
    const pie_ecosystem_values: Record<string, number> = {}

    treeMapValues.forEach((item: TreeMapEntry) => {
        if (!pie_species_values[item.species]) {
            pie_species_values[item.species] = item.total
        } else if (pie_species_values[item.species]) {
            pie_species_values[item.species] += item.total
        }

        if (!pie_ecosystem_values[item.ecosystem]) {
            pie_ecosystem_values[item.ecosystem] = item.total
        } else if (pie_ecosystem_values[item.ecosystem]) {
            pie_ecosystem_values[item.ecosystem] += item.total
        }
    })

    const pie_species_values_sorted = Object.fromEntries(
        Object.entries(pie_species_values).sort(([a], [b]) => a.localeCompare(b))
    );

    const pie_ecosystem_values_sorted = Object.fromEntries(
        Object.entries(pie_ecosystem_values).sort(([a], [b]) => a.localeCompare(b))
    );

    const treemapData = {
        datasets: [{
            data: treeMapValues,
            key: 'total',
            groups: ['ecosystem', 'species'],
            spacing: 0.5,
            borderWidth: 6,
            borderColor: 'rgba(200,200,200,1)',
            backgroundColor: '#d94801',
            hoverBackgroundColor: '#c2645d',
        }]
    }

    const treemapOptions = {
        plugins: {
            tooltip: {
                enabled: true,   // Explicitly ensure tooltips are enabled
            },
        },
    }

    const species_background_colors: Record<string, string> = {
        "Deep 7 Bottomfish": "#f5cb42",
        "Pelagics": "#f59342",
        "Reef-Associated": "#d94801",
        "Shallow Bottomfish": "#8c340e",
    }

    const ecosystem_background_colors: Record<string, string> = {
        "Coastal — Open Ocean": "#c4a699",
        "Inshore — Reef": "#f0ebe9"
    }

    const speciesPieData = {
        labels: Object.keys(pie_species_values_sorted),
        datasets: [{
            label: "Breakdown by Species",
            data: Object.values(pie_species_values_sorted),
            backgroundColor: Object.keys(pie_species_values_sorted).map((e: string) => species_background_colors[e]),
            hoverOffset: 5,
            borderWidth: 3,
            borderColor: "white"
        }]
    }

    const ecosystemPieData = {
        labels: Object.keys(pie_ecosystem_values_sorted),
        datasets: [{
            label: "Breakdown by Ecosystem",
            data: Object.values(pie_ecosystem_values_sorted),
            backgroundColor: Object.keys(pie_ecosystem_values_sorted).map((e: string) => ecosystem_background_colors[e]),
            hoverOffset: 5,
            borderWidth: 3,
            borderColor: "white"
        }]
    }

    const pieOptions = {
        plugins: {
            legend: {
                display: false
            }
        }
    }

    const currentExchangeValue = sortedTotals[selectedArea].exchange_value
    const rank = sortedTotals[selectedArea].rank
    const num_locations = Object.keys(sortedTotals).length
    const percentile = ((num_locations - rank) / num_locations).toFixed(2)

    return (
        <div className={styles["full-data-view-container"]}>
            <p className={styles["location-name-header"]}>{selectedArea}</p>
            <div className={styles["metric-hero-card"]}>
                <div className={styles["metric-hero-value"]}>{formatCurrency(currentExchangeValue)}</div>
                <div className={styles["metric-hero-label"]}>TOTAL EXCHANGE VALUE</div>
                <div className={styles["metric-trend"]}>Higher than {num_locations - rank} of {num_locations} catchment areas ({percentile}%)</div>
            </div>

            <div>
                <p className={styles["graph-title"]}>Total exchange value by year</p>
                <p className={styles["graph-option"]}>Show <select name="" id="" onChange={(e) => setYrMovingAvg(Number(e.target.value))} className={styles["yr-option"]}>
                    <option key={0} value={0} selected>--</option>
                    {Array.from({ length: 10 }, (_, i) => (
                        <option key={i} value={i+1}>{i + 1}-year</option>
                    ))}
                    </select>moving average
                </p>
                <Chart type="bar" data={trendDataForChartJS} options={chartOption}/>
            </div>
            <br />
            <div>
                <p className={styles["graph-title"]}>How this exchange value is split</p>

                <div className={styles["format-option"]}>
                    <p className={styles["option-text"]}>View as</p>
                    <div className={styles["format-option-toggle"]}>
                        <p className={`${styles["format-option-toggle-left"]} ${breakdownType == "pie" ? styles.active : ""}`} onClick={() => setBreakdownType("pie")}>{breakdownType == "pie" ? "Pie ☑" : "Pie"}</p>
                        <p className={`${styles["format-option-toggle-middle"]} ${breakdownType == "tree" ? styles.active : ""}`} onClick={() => setBreakdownType("tree")}>{breakdownType == "tree" ? "Tree ☑" : "Tree"}</p>
                        <p className={`${styles["format-option-toggle-right"]} ${breakdownType == "raw" ? styles.active : ""}`} onClick={() => setBreakdownType("raw")}>{breakdownType == "raw" ? "Raw ☑" : "Raw"}</p>
                    </div>
                </div>
                
                {breakdownType == "pie" && (<>
                    <div className={styles["legend-breakdown-div"]}>
                        <div className={styles["pie-chart-legend"]}>
                            <p className={styles["pie-chart-title"]}>By species</p>
                            {Object.keys(pie_species_values_sorted).map((key: string) => (
                                <div className={styles["pie-chart-legend-indiv"]}>
                                    <div style={{backgroundColor: species_background_colors[key]}} className={styles["pie-chart-legend-color"]}></div>
                                    <p className={styles["pie-chart-legend-text"]}>{key}</p>
                                </div>
                            ))}
                        </div>
                        <div className={styles["pie-chart"]}><Doughnut data={speciesPieData} options={pieOptions}/></div>
                    </div>
                    <br />
                    <div className={styles["legend-breakdown-div"]}>
                        <div className={styles["pie-chart-legend"]}>
                            <p className={styles["pie-chart-title"]}>By Ecosystem</p>
                            {Object.keys(pie_ecosystem_values_sorted).map((key: string) => (
                                <div className={styles["pie-chart-legend-indiv"]}>
                                    <div style={{backgroundColor: ecosystem_background_colors[key]}} className={styles["pie-chart-legend-color"]}></div>
                                    <p className={styles["pie-chart-legend-text"]}>{key}</p>
                                </div>
                            ))}
                        </div>
                        <div className={styles["pie-chart"]}><Doughnut data={ecosystemPieData} options={pieOptions}/></div>
                    </div>
                </>)}

                {breakdownType == "tree" && <Chart type="treemap" data={treemapData}/>}

                {breakdownType == "raw" && <p>coming soon...</p>}

                
            </div>
        </div>
    )

    /*return (<>

        <div className="raw-data-section">
            <button className="raw-data-toggle" onClick={() => setShowRawData((v) => !v)}>
                <span className="raw-data-toggle-arrow">{showRawData ? "▲" : "▼"}</span>Show raw data
            </button>

            {showRawData && (
            <table className="data-table">
                <thead>
                <tr>
                    <th>Year</th>
                    <th>Species</th>
                    <th>Ecosystem</th>
                    <th>Value</th>
                </tr>
                </thead>
                <tbody>
                {tableRows.map((row, i) => (
                    <tr key={i}>
                    <td>{row.year}</td>
                    <td>{row.species_group}</td>
                    <td>{row.ecosystem_type}</td>
                    <td>{formatCurrency(row.exchange_value)}</td>
                    </tr>
                ))}
                </tbody>
                <tfoot>
                <tr>
                    <td colSpan={3}>Total</td>
                    <td>{formatCurrency(tableTotal)}</td>
                </tr>
                </tfoot>
            </table>)}
        </div>
    </>)*/
}
    
    