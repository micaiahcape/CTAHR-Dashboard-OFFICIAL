"use client";

import { useEffect, useState, useMemo } from "react";
import { MapContainer, TileLayer, ZoomControl } from "react-leaflet";
import L, { LatLngExpression } from "leaflet";
import GeoJSONLayer from "../shared/GeoJSONLayer";
import DashboardFilterMenu from "../shared/DashboardFilterMenu";
import DataDownload from "../shared/DataDownload";
import Legend from "../shared/Legend";
import styles from "@/css/dashboard.module.css";
import { FilterPosition } from "./DashboardFINAL";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faX, faSliders } from '@fortawesome/free-solid-svg-icons'
// @ts-ignore
import "leaflet/dist/leaflet.css";

export interface ColorThresholds {
    colors: string[],
    thresholds: number[],
    thresholdDisplays: string[]
}

export interface FilterDescription {
    btnVars: string[],
    dropdownVars: string[],
    singleRangeVars: string[],
    doubleRangeVars: string[],
    displayText: Record<string, string>, // must be "variable name": "display"
    correspondingVariable: Record<string, any>
}

export interface DataViewProps<TRow, TFilter> {
    selectedArea: string,
    currentFilter: TFilter
    inputRows: TRow[]
    aggByLocation: Record<string, any>
}

const position: LatLngExpression = [20.5, -157.5];

interface DashboardProps<TRow, TFilter extends Record<string, any>> {
    geoJSONPath: string,
    filterPosition: FilterPosition
    showMap: boolean,
    // DataDisplayComponent: ({selectedArea, currentFilter, inputRows, aggTotals}: DataViewProps) => React.ReactNode
    DataDisplayComponent: React.ComponentType<DataViewProps<TRow, TFilter>>
    uniqFunctions: {
        parseGeoJSONFn: (rawGeoJSON: any[]) => TRow[];
        establishFilterFn: (rows: TRow[]) => {
            filterOptions: Record<string, any[]>,
            defaultFilter: TFilter,
            filterDescriptions: FilterDescription,
        }
        filterFn: (rows: TRow[], filter: TFilter) => Record<string, any>;
        downloadFn: (rows: TRow[], filter: TFilter) => {
            raw_downloadable: Record<string, any>[] | [],
            agg_downloadable: Record<string, any>[] | [],
        }
        colorCalculationFn: (agg: Record<string, any>, defaultColors?: [string, string], numWholeSegments?: number) => ColorThresholds;
        newGeoJSONFn: (originalGeoJSON: any, agg: Record<string, any>, appliedFilter?: Record<string, any>) => any;
    },
    getToolTip: (feat: any, appliedFilters: TFilter, colorThresholds: ColorThresholds) => React.ReactNode,
    getTitle: (appliedFilters: TFilter) => {
        mapTitle: React.ReactNode,
        legendTitle: React.ReactNode,
    },
}

export default function DashboardTemplate<TRow, TFilter extends Record<string, any>> ({
    geoJSONPath,
    uniqFunctions,
    DataDisplayComponent,
    showMap,
    filterPosition,
    getToolTip,
    getTitle,
} : DashboardProps<TRow, TFilter>) {
    const [geoData, setGeoData] = useState(null);
    const [selectedArea, setSelectedArea] = useState("");
    const [activeTab, setActiveTab] = useState<"filter" | "viz">("filter");

    // filters
    const [currentFilter, setCurrentFilter] = useState<TFilter | {}>({})
    const [filterShown, setFilterShown] = useState<Boolean>(false)

    // for the legend
    const [colorRange, setColorRange] = useState<[string, string] | undefined>()
    const [numWholeSegments, setNumWholeSegments] = useState<number | undefined>()

    // Load data
    useEffect(() => {
        async function loadData() {
            const geo = await fetch(geoJSONPath)
            const json = await geo.json()
            setGeoData(json)
        }
        if (showMap && !geoData) {
            loadData();
            console.log(`finished getting data from: ${geoJSONPath}`)
        } else {
            console.log("nothing to fetch here...")
        }
    }, [showMap]);

    // ==============> these functions below will only run ONCE, when the component mounts.

    // convert geoJSON into rows
    const rowData: any = useMemo(() => geoData ? uniqFunctions.parseGeoJSONFn(geoData) : null, [geoData])

    // extract filter ranges from rows
    const filterInfo = useMemo(() => rowData ? uniqFunctions.establishFilterFn(rowData) : null, [rowData])

    const defaultFilter = filterInfo ? filterInfo.defaultFilter : {}

    // find the default filter
    if (Object.keys(currentFilter as Object).length == 0 && Object.keys(defaultFilter as Object).length > 0) {
        setCurrentFilter(defaultFilter)
    }

    // ==============> these functions below will only run when the filter is established/changed.

    const processed = useMemo(() => {
        // if the rows nor filters are established, the data will not get processed.
        if (Object.keys(currentFilter as Object).length <= 0 || !filterInfo || !rowData) return null;

        // actually filter the rows here. This turns it into the form of {location1: value1, location2: value2, location3: value3}
        const aggByLocation = uniqFunctions.filterFn(rowData, currentFilter as TFilter)

        // filter the rows in a way so it's download-ready.
        const {raw_downloadable, agg_downloadable} = uniqFunctions.downloadFn(rowData, currentFilter as TFilter)

        // reaggregate to GeoJSON
        const newGeoJSON = uniqFunctions.newGeoJSONFn(geoData, aggByLocation)

        return { aggByLocation, raw_downloadable, agg_downloadable, newGeoJSON }

    }, [currentFilter])

    // compute color breakdown. Returns an object for showing the thresholds and colors.
    // e.g. {thresholds: [0, 100, 200], colors: ["red", "green", "blue", "yellow"], thresholdDisplays: ["0K", "0.1K", "0.2K"]}
    const colorBreakdowns = useMemo(() => processed ? uniqFunctions.colorCalculationFn(processed.aggByLocation, colorRange, numWholeSegments) : null, [colorRange, numWholeSegments, currentFilter])

    if (Object.keys(currentFilter as Object).length <= 0 || !filterInfo || !rowData || !processed || !colorBreakdowns) return <p>loading...</p>

    /* ============ STATE CHANGING FUNCTIONS BELOW. CALLED BY CHILD COMPONENTS ============ */

    // for changing the filter
    const handleFilterChange = (はい: Record<string, any> | undefined) => {
        // well this is pretty cool I never knew I can put japanese here :)
        if (はい) {
            setCurrentFilter({...はい})
        } else {
            setCurrentFilter(defaultFilter)
        }

    }

    // common function
    const handleAreaClick = (areaId: string) => {
        const next = selectedArea === areaId ? "" : areaId;
        setSelectedArea(next);
        if (next !== "") setActiveTab("viz");
    };

    // for the legend
    // only updates when user presses "submit."
    const handleColorChange = (clr1: string, clr2: string) => {
        const newArray: [string, string] = [clr1, clr2]
        setColorRange(newArray)
    }

    // updates whenever user drags the slider on the legend.
    const handleSegmentChange = (seg: number) => {
        setNumWholeSegments(seg)
    }

    const resetLegendSetting = () => {
        setColorRange(undefined)
        setNumWholeSegments(undefined)
    }

    return (
        <div className={styles["dashboard-main"]}>
            <div className={styles["central-panel"]}>

                {/* toggle filter button */}
                {!filterShown && <div style={{left: 0, top: filterPosition.yPos + "px"}} className={styles["left-nav-filter-btn"]} onClick={() => setFilterShown(!filterShown)}>
                    
                    <FontAwesomeIcon icon={faSliders} className={styles["left-nav-filter-icon"]}/> 
                </div>}
                
                <div className={styles["summary-display"]}>{getTitle(currentFilter as TFilter).mapTitle}</div>

                {(geoData && showMap) && 
                <div style={{ width: "100%", height: "100%" }}>
                    <Legend colorBreakdowns={colorBreakdowns} display={getTitle(currentFilter as TFilter).legendTitle} onChangeColor={handleColorChange} onChangeSegment={handleSegmentChange} onResetLegend={resetLegendSetting}/>
                      
                    <MapContainer center={position} zoom={7} zoomControl={false} style={{ width: "100%", height: "100%" }}>
                        <TileLayer attribution="Tiles &copy; Esri" url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}" />
                        <ZoomControl position="topright" />
                        <GeoJSONLayer
                            geoData={processed.newGeoJSON}
                            filter={currentFilter}
                            selectedArea={selectedArea}
                            colorBreakdowns={colorBreakdowns}
                            onCountyClickFn={handleAreaClick}
                            toolTipFn={getToolTip}
                        />
                    </MapContainer>

                    <DataDownload rawRows={processed.raw_downloadable} aggRows={processed.agg_downloadable}/>

                    {filterShown && (
                        <div style={{left: `${filterPosition.xPos}px`, top: `${filterPosition.yPos}px`}} className={styles["floating-filter"]}>
                            <DashboardFilterMenu
                                setShown={setFilterShown}
                                filterOptions={filterInfo ? filterInfo.filterOptions : {}} // shut up typescript
                                currentFilter={currentFilter}
                                filterDescriptions={filterInfo.filterDescriptions}
                                onChangeFilter={handleFilterChange}
                            />
                        </div>
                    )}
                </div>}
            </div>

            {selectedArea != "" && <div className={styles["data-panel"]}>
                <DataDisplayComponent 
                    selectedArea={selectedArea}
                    currentFilter={currentFilter}
                    inputRows={rowData}
                    aggByLocation={processed.aggByLocation}
                />
            </div>}
        </div>
    );
}
