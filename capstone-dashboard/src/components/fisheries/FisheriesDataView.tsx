import { useState, useEffect, useMemo } from "react";
import dynamic from "next/dynamic";
import { FisheriesDataRow, FisheryFilterSettings } from "./FisheriesDashboard2";
import { DataViewProps } from "../dashboard/DashboardTemplate";
import styles from "@/components/fisheries/fisheriesDataView.module.css"
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend } from 'chart.js'
import { Line } from "react-chartjs-2";
// const LineChart = dynamic(() => import("../shared/LineChart"), { ssr: false });

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend)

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

    if (selectedArea == "") {
        return (<p>Select an area pls</p>)
    }

    // sort the object.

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

        const getXYearMovingAverage = (numYears: number) => {
            let movingTotal = 0;
            let nonNullValuesInSlidingWindow = 0;
            const movingYearArray = []
            for (let i = 0; i < totals.length; i++) {
                if (totals[i] !== null) {
                    nonNullValuesInSlidingWindow += 1
                    movingTotal += Number(totals[i])
                }

                if (i < numYears-1) {
                    movingYearArray.push(null)
                } else {
                    if (totals[i - numYears] !== null) {
                        nonNullValuesInSlidingWindow -= 1
                        movingTotal -= Number(totals[i - numYears])
                    }

                    if (nonNullValuesInSlidingWindow == 0) {
                        movingYearArray.push(null)
                    } else {
                        movingYearArray.push(movingTotal)
                    }
                }
            }
            return movingYearArray
        }

        return ({
            years: year_list,
            byYear: totals,
            movingAvg3yr: getXYearMovingAverage(3),
            movingAvg5yr: getXYearMovingAverage(5),
            movingAvg10yr: getXYearMovingAverage(10),
        })

    }, [selectedArea])

    console.log(trendsForLocation)

    const options = {
        responsive: true,
        plugins: {
            legend: {
                position: 'top' as const
            },
            title: {
                display: true,
                text: 'Chart.js Line Chart'
            }
        }
    }

    const labels = ['January', 'February', 'March', 'April', 'May', 'June', 'July']

    const data = {
        labels,
        datasets: [
            {
            label: 'Dataset 1',
            data: [50, 70, 65, 20, 35, 60, 15],
            borderColor: 'rgb(255, 99, 132)',
            backgroundColor: 'rgba(255, 99, 132, 0.5)'
            }
        ]
    }

    const currentExchangeValue = sortedTotals[selectedArea].exchange_value
    const rank = sortedTotals[selectedArea].rank
    const num_locations = Object.keys(sortedTotals).length
    const percentile = ((num_locations - rank) / num_locations).toFixed(2)

    // ----------------------------------
    // Viz panel data
    // ----------------------------------
    

    /*
    const panelRows = selectedArea
        ? filteredRows.filter((r) => r.area_name === selectedArea)
        : [];

    const byYear: Record<number, number> = {};
    const bySpecies: Record<string, number> = {};
    const byEcosystem: Record<string, number> = {};

    console.log(panelRows)

    panelRows.forEach((row) => {
        byYear[row.year] = (byYear[row.year] || 0) + row.exchange_value;
        bySpecies[row.species_group] = (bySpecies[row.species_group] || 0) + row.exchange_value;
        byEcosystem[row.ecosystem_type] = (byEcosystem[row.ecosystem_type] || 0) + row.exchange_value;
    });

    const yearEntries = Object.entries(byYear)
        .map(([k, v]) => [Number(k), v] as [number, number])
        .sort(([a], [b]) => a - b);

    console.log(yearEntries)

    const speciesEntries = Object.entries(bySpecies).sort(([, a], [, b]) => b - a);
    const ecosystemEntries = Object.entries(byEcosystem).sort(([, a], [, b]) => b - a);

    const maxSpecies = Math.max(...speciesEntries.map(([, v]) => v), 1);
    const maxEco = Math.max(...ecosystemEntries.map(([, v]) => v), 1);

    const tableTotal = panelRows.reduce((sum, r) => sum + r.exchange_value, 0);
    const tableRows = panelRows
        .slice()
        .sort((a, b) => a.year !== b.year ? a.year - b.year : a.species_group.localeCompare(b.species_group));

    let trendPct: number | null = null;
    let firstYear: number | null = null;
    let lastYear: number | null = null;
    if (yearEntries.length >= 2) {
        firstYear = yearEntries[0][0];
        lastYear = yearEntries[yearEntries.length - 1][0];
        const firstVal = yearEntries[0][1];
        const lastVal = yearEntries[yearEntries.length - 1][1];
        if (firstVal > 0) trendPct = ((lastVal - firstVal) / firstVal) * 100;
    }

    const topSpecies = speciesEntries[0]?.[0] ?? null;
    const topEcosystem = ecosystemEntries[0]?.[0] ?? null;

    const trendIsUp = trendPct !== null && trendPct > 0;
    const trendLabel = trendIsUp ? "Improving" : "Declining";

    const summaryText = (() => {
        const parts: string[] = [];
        if (trendPct !== null && firstYear && lastYear) {
        parts.push(
            `Exchange value ${trendIsUp ? "improved" : "declined"} ${Math.abs(trendPct).toFixed(1)}% from ${firstYear} to ${lastYear}.`
        );
        }
        if (topSpecies) parts.push(`${topSpecies} contributed the most across species.`);
        if (topEcosystem) parts.push(`The ${topEcosystem} ecosystem was the top contributor.`);
        return parts.join(" ");
    })();*/

    return (
        <div className={styles["full-data-view-container"]}>
            <p className={styles["location-name-header"]}>{selectedArea}</p>
            <div className={styles["metric-hero-card"]}>
                <div className={styles["metric-hero-value"]}>{formatCurrency(currentExchangeValue)}</div>
                <div className={styles["metric-hero-label"]}>TOTAL EXCHANGE VALUE</div>
                <div className={styles["metric-trend"]}>Higher than {num_locations - rank} of {num_locations} catchment areas ({percentile}%)</div>
            </div>
            <p>{JSON.stringify(trendsForLocation)}</p>

            <Line options={options} data={data} />
        </div>
    )

    /*return (<>
        <div className="viz-header">
            <div>
                <div className="data-panel-title">
                    {dataset === "comm" ? selectedArea : `${selectedArea} County`}
                </div>
                <div className="data-panel-subtitle">
                    {tableRows.length} record{tableRows.length !== 1 ? "s" : ""}&nbsp;&mdash;&nbsp;Total {formatCurrency(tableTotal)}
                </div>
            </div>
            <button className="data-panel-close" onClick={() => resetFiltersOnClose()}>✕</button>
        </div>

        {(() => {
            const fishAccent = trendPct !== null && trendIsUp ? "#4caf82" : "#d94801";
            return (
            <>
                <div className="metric-hero-card" style={trendPct !== null ? { borderLeftColor: fishAccent } : undefined}>

                    <div className="metric-hero-value" style={trendPct !== null ? { color: fishAccent } : undefined}>{formatCurrency(tableTotal)}</div>
                    <div className="metric-hero-label">TOTAL EXCHANGE VALUE</div>

                    {trendPct !== null && (
                        <div className="metric-trend">
                        <span className="metric-trend-arrow" style={{ color: fishAccent }}>
                            {trendIsUp ? "▲" : "▼"}
                        </span>
                        <span className="metric-trend-pct" style={{ color: fishAccent }}>
                            {Math.abs(trendPct).toFixed(1)}%
                        </span>
                        <span className={`metric-trend-label ${trendIsUp ? "trend-up" : "trend-down"}`}>
                            {trendLabel}
                        </span>
                        </div>
                    )}

                    {summaryText && <p className="metric-summary">{summaryText}</p>}
                </div>

                {yearEntries.length > 0 && (
                <div className="chart-section">
                    <div className="chart-section-label">Exchange Value Trend by Year</div>
                    <LineChart entries={yearEntries} color={fishAccent} />
                </div>)}
            </>);
        })()}

        {speciesEntries.length > 0 && (
            <div className="chart-section">
            <div className="chart-section-label">By Species Group</div>
            {speciesEntries.map(([name, value]) => (
                <div key={name} className="bar-row">
                <div className="bar-name" title={name}>{name}</div>
                <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${(value / maxSpecies) * 100}%` }} />
                </div>
                <div className="bar-value">{formatCurrency(value)}</div>
                </div>
            ))}
            </div>
        )}

        {ecosystemEntries.length > 0 && (
        <div className="chart-section">
            <div className="chart-section-label">By Ecosystem Type</div>
            {ecosystemEntries.map(([name, value]) => (
                <div key={name} className="bar-row">
                    <div className="bar-name" title={name}>{name}</div>
                    <div className="bar-track">
                        <div className="bar-fill" style={{ width: `${(value / maxEco) * 100}%` }} />
                    </div>
                    <div className="bar-value">{formatCurrency(value)}</div>
                </div>
            ))}
        </div>)}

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
    
    