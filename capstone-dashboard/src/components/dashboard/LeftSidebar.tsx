/*
 * Left navigation sidebar. Displays the Oleson Lab logo and title, and lets
 * the user switch between the Fisheries layer and the Ecosystem Extents layer.
 * Calls onLayerChange to reset selected map regions when the layer is toggled.
 */
"use client";

import styles from "@/css/leftSideBar.module.css"
import React, { useState, useRef, useEffect, useLayoutEffect } from 'react'
import Image from "next/image";

interface LeftSidebarProps {
  setLayer: (layer: string) => void;
  datatype: string;
  setDatatype: (datatype: string) => void;
  onFilterPosChange: (x: number, y: number) => void;
}

export default function LeftSidebar({ setLayer, datatype, setDatatype, onFilterPosChange }: LeftSidebarProps) {
  const [currentLayer, setCurrentLayer] = useState<string>("fisheries")
  const [reRendered, setReRendered] = useState<Boolean>(false)

  // refs (I can't think of any other way to do this 😭)
  // for the sidebar itself
  const navRef = useRef<HTMLDivElement>(null);

  // for the two buttons' positions that need to be calculated
  const fisheries_noncomm_btn = useRef<HTMLButtonElement>(null)
  const extents_btn = useRef<HTMLButtonElement>(null)

  const calculateFilterBtnPos = () => {

    console.log("RECALCULATING OKAY?")
    let xPos = 0
    let yPos = 0

    if (currentLayer == "fisheries" && fisheries_noncomm_btn.current) {
      const rect = fisheries_noncomm_btn.current.getBoundingClientRect()
      xPos = rect.width*0.05
      yPos = (rect.top + rect.bottom) / 2

    } else if (currentLayer == "extents" && extents_btn.current) {
      const rect = extents_btn.current.getBoundingClientRect()      
      xPos = rect.width*0.05
      yPos = (rect.top + rect.bottom) / 2
    }

    onFilterPosChange(xPos, yPos)
  }

  // useLayoutEffect runs before the browser "paints" the element, when the position is calculated, or when the currentLayer fully updates.
  useEffect(() => {
    
    // initially measures where the button should be.
    calculateFilterBtnPos();

    // keeps an "eye" on the div, and reruns the calculation if the size of it changes.
    const ro = new ResizeObserver(calculateFilterBtnPos);
    if (navRef.current) ro.observe(navRef.current);
    window.addEventListener("resize", calculateFilterBtnPos)

    // right before currentLayer or datatype changes, disconnect the observer and remove the event listener.
    return(() => {
      ro.disconnect()
      window.removeEventListener("resize", calculateFilterBtnPos)
    })
  }, [currentLayer])

  const handleLayer = (val: string) => {
    console.log("======================> CHANGING MAP")
    setCurrentLayer(val);
    if (val == "fisheries") {
      setDatatype("noncomm")
    } else {
      setDatatype("terrestrial")
    }
    setLayer(val);
  };

  const handleDataType = (val: string, evt: React.MouseEvent<HTMLButtonElement>) => {
    const rect = evt.currentTarget.getBoundingClientRect()
    const xPos = rect.width*0.05
    const yPos = (rect.top + rect.bottom) / 2
    onFilterPosChange(xPos, yPos)
    setDatatype(val);
  };

  return (
    <div className={styles["left-nav"]}>
      {/* this is the container that grows/shrinks based on content. */}
      <div ref={navRef}>
        <Image src="/logo.png" className={styles["left-nav-logo"]} alt="Oleson Lab" width={144} height={144} unoptimized />
        <div className={styles["left-nav-title"]}>Hawaiʻi</div>
        <div className={styles["left-nav-subtitle"]}>Ecosystem Accounts</div>

        <div className={`${styles["left-nav-item"]} ${currentLayer === "fisheries" ? styles.active : ""}`}>
          <button onClick={(e) => {handleLayer("fisheries")}} className={styles["left-nav-item-title"]}>Fisheries</button>
          {currentLayer === "fisheries" && (
            <div>
                <button className={`${styles["left-nav-subitem"]} ${datatype === "noncomm" ? styles.active : ""}`} onClick={(e) => handleDataType("noncomm", e)} ref={fisheries_noncomm_btn}>Non-Commercial EVs</button>
                <button className={`${styles["left-nav-subitem"]} ${datatype === "comm" ? styles.active : ""}`} onClick={(e) => handleDataType("comm", e)} >Commercial EVs</button>
            </div>
          )}
        </div>


        <div className={`${styles["left-nav-item"]} ${currentLayer === "extents" ? styles.active : ""}`}>
          <button onClick={() => {handleLayer("extents")}} className={styles["left-nav-item-title"]}>Extents</button>
          {currentLayer === "extents" && (
            <div>
              <button className={`${styles["left-nav-subitem"]} ${datatype === "terrestrial" ? styles.active : ""}`} onClick={(e) => handleDataType("terrestrial", e)} ref={extents_btn} >Terrestrial Extents</button>
              <button className={`${styles["left-nav-subitem"]} ${datatype === "marine" ? styles.active : ""}`} onClick={(e) => handleDataType("marine", e)} >Marine Extents</button>
            </div>
          )}
        </div>

        <div className={`${styles["left-nav-item"]} ${currentLayer === "recreation" ? styles.active : ""}`}>
          <p className={styles["left-nav-item-title"]}>Recreation</p>
        </div>
      </div>
    </div>
  );
}
