/** Scene plugin copy: tool rows, panel, weather dock, chart labels. */
export const NS = 'scene'

/** Locale keys owned by the agricultural scene plugin. */
export type SceneKey =
  | 'analysis.loading' | 'analysis.unavailable' | 'analysis.csv' | 'analysis.png'
  | 'analysis.chart' | 'analysis.table' | 'analysis.map' | 'analysis.locate' | 'analysis.missing'
  | 'analysis.empty' | 'analysis.pages' | 'analysis.previous' | 'analysis.next' | 'analysis.sources'
  | 'delivery.word' | 'delivery.pdf' | 'delivery.busy' | 'delivery.failed' | 'delivery.retry'
  | 'delivery.previewUnavailable' | 'delivery.latest' | 'delivery.preview' | 'delivery.review' | 'delivery.unavailable' | 'delivery.workbench'

  | 'plot.location' | 'plot.area' | 'plot.mu' | 'plot.crop' | 'plot.station' | 'plot.enterprise' | 'plot.search' | 'plot.noMatches'
  | 'plot.stationAction' | 'plot.forecastAction' | 'plot.riskAction'
  | 'plot.stationPrompt' | 'plot.forecastPrompt' | 'plot.riskPrompt'
  | 'case.loading' | 'case.failed' | 'case.unavailable' | 'case.searchTitle' | 'case.mock' | 'case.empty'
  | 'case.matches' | 'case.noFilters' | 'case.missing' | 'case.noneRecorded' | 'case.viewEvidence'
  | 'case.source' | 'case.fullText' | 'case.period' | 'case.parents' | 'case.unknown' | 'case.impact'
  | 'case.stagePollination' | 'case.stageSeedling' | 'case.stageFilling' | 'case.stageMaturity'
  | 'case.hazardHeat' | 'case.hazardCold' | 'case.hazardWindRain'
  | 'case.weather' | 'case.maximum' | 'case.minimum' | 'case.duration' | 'case.soil' | 'case.wind' | 'case.rain' | 'case.classification'
  | 'case.recommended' | 'case.executed' | 'case.outcome' | 'case.limitations'
  | 'row.title'
  | 'row.weatherTitle'
  | 'row.unknown'
  | 'panel.title'
  | 'panel.guideDescription'
  | 'panel.leafletMissing'
  | 'panel.status'
  | 'panel.idle'
  | 'panel.weatherTitle'
  | 'panel.noData'
  | 'panel.offline'
  | 'panel.close'
  | 'panel.expand'
  | 'panel.reopenChart'
  | 'panel.analyze'
  | 'panel.analyzing'
  | 'panel.analyzeFailed'
  | 'panel.analyzePrompt'
  | 'panel.metricSeparator'
  | 'panel.noteLabel'
  | 'panel.simulatedData'
  | 'panel.ruleVersion'
  | 'panel.observedAt'
  | 'panel.snapshotAt'
  | 'panel.observationRange'
  | 'panel.queryRange'
  | 'panel.forecastIssuedAt'
  | 'panel.visibleMetrics'
  | 'panel.riskSummary'
  | 'panel.noRisk'
  | 'panel.threshold'
  | 'panel.maximum'
  | 'panel.minimum'
  | 'panel.triggeredAt'
  | 'panel.demoDisclaimer'
  | 'panel.dataReady'
  | 'panel.stateUpdating'
  | 'panel.stateUpdateFailed'
  | 'panel.reportTitle'
  | 'panel.reportMock'
  | 'panel.reportReview'
  | 'panel.reportIssuedAt'
  | 'panel.reportWindow'
  | 'panel.reportSources'
  | 'panel.reportInvalid'
  | 'panel.stationLegend'
  | 'status.normal'
  | 'status.warning'
  | 'status.danger'
  | 'status.offline'
  | 'status.no_data'
  | 'baseMap.label'
  | 'baseMap.satellite'
  | 'baseMap.street'
  | 'baseMap.dark'
  | 'baseMap.terrain'
  | 'metric.temperature'
  | 'metric.humidity'
  | 'metric.windSpeed'
  | 'metric.precipitation'
  | 'metric.soilMoisture'
  | 'table.station'
  | 'table.type'
  | 'table.current'
  | 'table.threshold'
  | 'table.time'
  | 'workbench.navTitle'
  | 'risk.pending'
  | 'grid.coordinates'
  | 'workbench.mapDetails'
  | 'platform.title'
  | 'workbench.pageTitle'
  | 'workbench.pageSubtitle'
  | 'workbench.modeObservations'
  | 'workbench.modeForecast'
  | 'workbench.modeComparison'
  | 'climate.presetAnchor' | 'climate.exportFailed'
  | 'climate.availabilityLoading'
  | 'climate.availabilityFailed'
  | 'climate.noArchive'
  | 'climate.archiveRange'
  | 'climate.archiveDelayed'
  | 'climate.coverage'
  | 'climate.definitionTitle'
  | 'climate.definitions'
  | 'climate.precipitationDifference'
  | 'climate.basisNote'
  | 'climate.missingAdvice'
  | 'climate.exportContext'
  | 'climate.exportedAt'
  | 'climate.detailExport'
  | 'climate.trace'
  | 'climate.mock'
  | 'climate.real'
  | 'climate.reference'
  | 'climate.cross'
  | 'climate.interpret'
  | 'climate.interpretPlot'
  | 'climate.plotContext'
  | 'climate.plotContextWithStage'
  | 'climate.loadFailed'
  | 'climate.missing'
  | 'climate.noStation'
  | 'climate.heat'
  | 'climate.rain'
  | 'climate.hot'
  | 'climate.cold'
  | 'climate.degree'
  | 'climate.days'
  | 'climate.recent'
  | 'climate.month'
  | 'climate.season'
  | 'climate.year'
  | 'climate.period'
  | 'climate.average'
  | 'climate.normal'
  | 'climate.other'
  | 'climate.daily'
  | 'climate.total'
  | 'climate.ten'
  | 'climate.monthly'
  | 'climate.diff'
  | 'climate.bad'
  | 'climate.skip'
  | 'climate.note'
  | 'climate.ai'
  | 'climate.prompt'
  | 'climate.failed'
  | 'climate.detail'
  | 'climate.viewChart'
  | 'climate.viewTable'
  | 'workbench.modeKnowledge'
  | 'knowledge.navTitle'
  | 'knowledge.pageTitle'
  | 'knowledge.pageSubtitle'
  | 'knowledge.unavailable'
  | 'knowledge.upload'
  | 'knowledge.purgeExpired'
  | 'knowledge.purging'
  | 'knowledge.purgeResult'
  | 'knowledge.refresh'
  | 'knowledge.kpiTotal'
  | 'knowledge.kpiSearchable'
  | 'knowledge.kpiPendingReview'
  | 'knowledge.kpiProcessing'
  | 'knowledge.kpiDisabledExpired'
  | 'knowledge.kpiActiveVectors'
  | 'knowledge.searchPlaceholder'
  | 'knowledge.filterCategoryAll'
  | 'knowledge.filterReviewAll'
  | 'knowledge.filterLifecycleAll'
  | 'knowledge.filterExpiredOnly'
  | 'knowledge.catMaterial'
  | 'knowledge.catRule'
  | 'knowledge.catGrowthAdvice'
  | 'knowledge.catCase'
  | 'knowledge.catExpertExp'
  | 'knowledge.catTemplate'
  | 'knowledge.catIndicator'
  | 'knowledge.statusSearchable'
  | 'knowledge.statusPendingReview'
  | 'knowledge.statusApproved'
  | 'knowledge.statusRejected'
  | 'knowledge.statusDisabled'
  | 'knowledge.statusDeleted'
  | 'knowledge.statusExpired'
  | 'knowledge.statusQueued'
  | 'knowledge.statusParsing'
  | 'knowledge.statusChunking'
  | 'knowledge.statusEmbedding'
  | 'knowledge.statusCompleted'
  | 'knowledge.statusFailed'
  | 'knowledge.emptyDocs'
  | 'knowledge.selectDocHint'
  | 'knowledge.tabOverview'
  | 'knowledge.tabChunks'
  | 'knowledge.tabRetrieve'
  | 'knowledge.chunksCount'
  | 'knowledge.vectorsCount'
  | 'knowledge.pipelineTitle'
  | 'knowledge.pipelineProgress'
  | 'knowledge.pipelineWarnings'
  | 'knowledge.pipelineReprocess'
  | 'knowledge.pipelineReprocessing'
  | 'knowledge.chunkSizeLabel'
  | 'knowledge.chunkOverlapLabel'
  | 'knowledge.reviewTitle'
  | 'knowledge.reviewCommentPlaceholder'
  | 'knowledge.reviewApprove'
  | 'knowledge.reviewReject'
  | 'knowledge.reviewLogsTitle'
  | 'knowledge.reviewLogsEmpty'
  | 'knowledge.actionDisable'
  | 'knowledge.actionSoftDelete'
  | 'knowledge.disableModalTitle'
  | 'knowledge.disableModalDesc'
  | 'knowledge.disableReasonPlaceholder'
  | 'knowledge.disableConfirm'
  | 'knowledge.cancel'
  | 'knowledge.metaTitle'
  | 'knowledge.metaSourceOrg'
  | 'knowledge.metaValidFrom'
  | 'knowledge.metaValidTo'
  | 'knowledge.metaSave'
  | 'knowledge.metaSaving'
  | 'knowledge.metaSaved'
  | 'knowledge.uploadModalTitle'
  | 'knowledge.uploadFileLabel'
  | 'knowledge.uploadFileHint'
  | 'knowledge.uploadTitleLabel'
  | 'knowledge.uploadCategoryLabel'
  | 'knowledge.uploadSourceOrgLabel'
  | 'knowledge.uploadGrowthLabel'
  | 'knowledge.uploadHazardLabel'
  | 'knowledge.uploadSubmit'
  | 'knowledge.uploadSubmitting'
  | 'knowledge.uploadFileRequired'
  | 'knowledge.uploadFileTooLarge'
  | 'knowledge.chunksLevelChild'
  | 'knowledge.chunksLevelParent'
  | 'knowledge.chunksTypeTable'
  | 'knowledge.chunksTypeText'
  | 'knowledge.chunksTypeParent'
  | 'knowledge.chunksVectorReady'
  | 'knowledge.chunksVectorCleared'
  | 'knowledge.chunksEmpty'
  | 'knowledge.chunksPageInfo'
  | 'knowledge.chunksPrev'
  | 'knowledge.chunksNext'
  | 'knowledge.chunksPageLabel'
  | 'knowledge.retrieveTitle'
  | 'knowledge.retrievePlaceholder'
  | 'knowledge.retrieveAction'
  | 'knowledge.retrieveRunning'
  | 'knowledge.retrieveEmpty'
  | 'knowledge.retrieveSummary'
  | 'knowledge.retrieveShowParent'
  | 'knowledge.retrieveHideParent'
  | 'knowledge.retrieveParentLabel'
  | 'knowledge.retrieveRelatedCondition'
  | 'knowledge.retrieveRelatedTable'
  | 'knowledge.importedNoReprocess'
  | 'knowledge.loadFailed'
  | 'knowledge.actionFailed'
  | 'knowledge.stageDuration'
  | 'knowledge.stageChunkStats'
  | 'knowledge.stageVectorStats'
  | 'knowledge.retrieveTopK'
  | 'knowledge.retrieveDenseScore'
  | 'knowledge.retrieveSparseScore'
  | 'knowledge.retrieveFinalScore'
  | 'knowledge.filterQuickAll'
  | 'knowledge.filterQuickActive'
  | 'knowledge.filterQuickPending'
  | 'knowledge.filterQuickInactive'
  | 'knowledge.docParagraphSummary'
  | 'knowledge.uploadAdvancedToggle'
  | 'knowledge.pipelineToggleShow'
  | 'knowledge.pipelineToggleHide'
  | 'knowledge.retrieveMatchPct'
  | 'knowledge.actionApproveLog'
  | 'knowledge.actionRejectLog'
  | 'knowledge.actionDisableLog'
  | 'knowledge.actionRestoreLog'
  | 'knowledge.actionPurgeLog'
  | 'knowledge.filterQuickDisabled'
  | 'knowledge.filterQuickExpired'
  | 'knowledge.tabIndexes'
  | 'knowledge.actionRestore'
  | 'knowledge.authoritativeBadge'
  | 'knowledge.validUntil'
  | 'knowledge.validityWindow'
  | 'knowledge.validityPermanent'
  | 'knowledge.duplicateNotice'
  | 'knowledge.disabledInfo'
  | 'knowledge.metaAuthorityNote'
  | 'knowledge.metaAuthoritative'
  | 'knowledge.metaAreaScope'
  | 'knowledge.metaGrowthScope'
  | 'knowledge.metaHazardType'
  | 'knowledge.metaFileSize'
  | 'knowledge.metaCreatedBy'
  | 'knowledge.metaIndexVersion'
  | 'knowledge.jobHistoryTitle'
  | 'knowledge.retrieveFilterStages'
  | 'knowledge.retrieveFilterHazards'
  | 'knowledge.retrieveFilterRegions'
  | 'knowledge.retrieveFilterIndexVersion'
  | 'knowledge.indexTitle'
  | 'knowledge.indexActiveLabel'
  | 'knowledge.indexLoading'
  | 'knowledge.indexEmpty'
  | 'knowledge.indexRebuild'
  | 'knowledge.indexRebuilding'
  | 'knowledge.indexTargetVersion'
  | 'knowledge.indexNotes'
  | 'knowledge.indexVersionRequired'
  | 'knowledge.indexRebuildOk'
  | 'knowledge.indexActivate'
  | 'knowledge.indexActivating'
  | 'knowledge.indexActivateOk'
  | 'knowledge.indexRollback'
  | 'knowledge.indexRollbackOk'
  | 'knowledge.indexCanaryOpen'
  | 'knowledge.indexCanaryRun'
  | 'knowledge.indexCanaryRunning'
  | 'knowledge.indexCanaryQueries'
  | 'knowledge.indexCanaryRequired'
  | 'knowledge.indexCanarySummary'
  | 'knowledge.indexStatusActive'
  | 'knowledge.indexStatusCanary'
  | 'knowledge.indexStatusBuilding'
  | 'knowledge.indexStatusArchived'
  | 'knowledge.indexStatusRolledBack'
  | 'knowledge.indexStatusFailed'
  | 'knowledge.indexStats'
  | 'knowledge.indexParent'
  | 'knowledge.indexQuota'
  | 'workbench.showingPrevious' | 'workbench.warningsLoading' | 'workbench.warningsFailed' | 'workbench.warningsUpdatedAt'
  | 'workbench.refresh'
  | 'workbench.exportCsv'
  | 'workbench.retry'
  | 'workbench.loading'
  | 'workbench.loadFailed'
  | 'workbench.queryFailed'
  | 'workbench.kpiOnline'
  | 'workbench.kpiOffline'
  | 'workbench.kpiAlerts'
  | 'workbench.kpiPlots'
  | 'workbench.kpiSnapshot'
  | 'workbench.searchStations'
  | 'workbench.searchPlots'
  | 'workbench.filterAll'
  | 'workbench.filterOnline'
  | 'workbench.filterAlert'
  | 'workbench.filterOffline'
  | 'workbench.emptyStations'
  | 'workbench.emptyPlots'
  | 'workbench.windowLabel'
  | 'workbench.window24h'
  | 'workbench.window48h'
  | 'workbench.window72h'
  | 'workbench.window7d'
  | 'workbench.forecast24h'
  | 'workbench.forecast7d'
  | 'workbench.forecast10d'
  | 'workbench.layoutOverlay'
  | 'workbench.layoutSplit'
  | 'workbench.compareHint'
  | 'workbench.compareSelected'
  | 'workbench.statsMax'
  | 'workbench.statsMin'
  | 'workbench.statsRainSum'
  | 'workbench.statsCompleteness'
  | 'workbench.statsComplete'
  | 'workbench.statsIncomplete'
  | 'workbench.growthStage'
  | 'workbench.forecastRun'
  | 'workbench.validRange'
  | 'workbench.riskAuto'
  | 'workbench.riskHeat'
  | 'workbench.riskCold'
  | 'workbench.riskWindRain'
  | 'workbench.riskPlannedRain'
  | 'workbench.riskPlannedHeavyRain'
  | 'workbench.riskPlannedDrought'
  | 'workbench.riskPlannedTag'
  | 'workbench.riskLevelHigh'
  | 'workbench.riskLevelModerate'
  | 'workbench.riskLevelLow'
  | 'workbench.riskRunAction'
  | 'workbench.riskAssessing'
  | 'workbench.riskRuleIds'
  | 'workbench.riskAuthority'
  | 'workbench.riskDuration'
  | 'workbench.riskWindow'
  | 'workbench.matchedValue'
  | 'workbench.windowMetrics'
  | 'workbench.riskHoursUnit'
  | 'workbench.riskEvidence'
  | 'workbench.riskChartTitle'
  | 'workbench.riskTraceId'
  | 'workbench.riskThresholdHeading'
  | 'workbench.handoffReport'
  | 'workbench.handoffPrompt'
  | 'workbench.realData'
  | 'workbench.datasetVersion'
  | 'workbench.noReadings'
  | 'workbench.csvTime'
  | 'workbench.csvStation'
  | 'workbench.csvQuality'
  | 'workbench.csvStatus'
  | 'workbench.csvLeadHours'
  | 'workbench.warningsTitle'
  | 'workbench.warningsShort'
  | 'workbench.warningPanelCount'
  | 'workbench.warningOfficial'
  | 'workbench.warningDemo'
  | 'workbench.warningAnalyze'
  | 'workbench.warningAnalyzing'
  | 'workbench.warningAnalyzeFailed'
  | 'workbench.warningAnalyzePrompt'
  | 'workbench.warningExpand'
  | 'workbench.warningCollapse'
  | 'workbench.warningSeverityRed'
  | 'workbench.warningSeverityOrange'
  | 'workbench.warningSeverityYellow'
  | 'workbench.warningSeverityBlue'
  | 'workbench.panelToggle'
  | 'workbench.monitorToggle'
  | 'workbench.monitorTitle'
  | 'workbench.monitorClose'
  | 'workbench.monitorResize'
  | 'workbench.monitorWarningsHeading'
  | 'workbench.monitorNoWarnings'
  | 'workbench.monitorShowAllWarnings'
  | 'workbench.monitorCollapseWarnings'
  | 'workbench.monitorStationsHeading'
  | 'workbench.monitorStationCount'
  | 'workbench.monitorColStation'
  | 'workbench.monitorColTemp'
  | 'workbench.monitorColHumidity'
  | 'workbench.monitorColWind'
  | 'workbench.monitorColPrecip'
  | 'workbench.monitorOpenChart'
  | 'workbench.hazardRoadIcing'
  | 'workbench.hazardHeat'
  | 'workbench.hazardGale'
  | 'workbench.hazardColdWave'
  | 'workbench.hazardFrost'
  | 'workbench.hazardRainstorm'
  | 'workbench.hazardThunderstorm'
  | 'workbench.hazardHail'
  | 'workbench.hazardFog'
  | 'workbench.hazardHaze'
  | 'workbench.hazardSandstorm'
  | 'workbench.hazardBlizzard'
  | 'workbench.hazardDrought'
  | 'workbench.hazardLowTemp'
  | 'workbench.closeWarnings'
  | 'workbench.forecastSourceLabel'
  | 'workbench.forecastSourceGrid'
  | 'workbench.forecastSourceMock'
  | 'workbench.forecastStep'
  | 'workbench.productRuns'
  | 'workbench.precipitationProduct'
  | 'workbench.missingProducts'
  | 'workbench.windowCustom'
  | 'workbench.customStart'
  | 'workbench.customEnd'
  | 'workbench.applyCustomRange'
  | 'workbench.freshnessDelayed'
  | 'workbench.freshnessExpired'
  | 'workbench.stationRelationPending'
  | 'workbench.stationRelationConfirmed'
  | 'workbench.stationRelationConfirmAction'
  | 'workbench.unassignedTown'
  | 'workbench.forecastThresholdNote'
  | 'situation.warnings'
  | 'situation.highRiskBases'
  | 'situation.pendingReview'
  | 'situation.liveStations'
  | 'layer.controls'
  | 'layer.stations'
  | 'layer.parcels'
  | 'layer.grid'
  | 'layer.observationGrid'
  | 'grid.observationUnavailable'
  | 'grid.forecastUnavailable'
  | 'layer.gridTem'
  | 'layer.gridTemMax'
  | 'layer.gridTemMin'
  | 'layer.gridPre'
  | 'layer.gridPre12'
  | 'layer.gridWin'
  | 'layer.gridRhu'
  | 'layer.gridVis'
  | 'layer.gridValues'
  | 'layer.windField'
  | 'layer.clipNingxia'
  | 'layer.clipWuzhong'
  | 'layer.wuzhongBoundary'
  | 'layer.ningxiaBoundary'
  | 'layer.risk'
  | 'layer.riskHigh'
  | 'layer.riskModerate'
  | 'layer.riskLow'
  | 'layer.riskPending'
  | 'layer.warnings'
  | 'warnings.title'
  | 'warnings.empty'
  | 'warnings.official'
  | 'warnings.demo'
  | 'grid.obsHint'
  | 'grid.resetFilter'
  | 'timeline.label'
  | 'timeline.previous'
  | 'timeline.next'
  | 'timeline.play'
  | 'timeline.pause'
  | 'timeline.observation'
  | 'timeline.forecast'
  | 'timeline.empty'
  | 'card.riskTitle'
  | 'card.mapTitle'
  | 'card.loadingImage'
  | 'card.imageError'
  | 'card.downloadPng'
  | 'card.switchEnterprise'
  | 'card.switchOfficial'
  | 'card.draftWithMap'
  | 'card.draftWithMapPrompt'
  | 'card.conflictBadge'
  | 'card.missingDataBadge'
  | 'card.viewAnchor'
  | 'card.anchorTitle'
  | 'card.anchorVerified'
  | 'card.anchorLoading'
  | 'card.anchorFailed'
  | 'card.escalateManual'
  | 'card.escalatedReceipt'
  | 'card.feedbackHelpful'
  | 'card.feedbackInaccurate'
  | 'card.feedbackDone'
  | 'products.navTitle'
  | 'products.pageTitle'
  | 'products.pageSubtitle'
  | 'products.filterStatus'
  | 'products.versionNumber'
  | 'products.statusAll'
  | 'products.statusDraft'
  | 'products.statusPending'
  | 'products.statusReturned'
  | 'products.statusApproved'
  | 'products.statusPublished'
  | 'products.statusVoided'
  | 'products.empty'
  | 'products.selectHint'
  | 'products.colFacts'
  | 'products.colKnowledge'
  | 'products.colContent'
  | 'products.noCitations'
  | 'products.diffTitle'
  | 'products.commentPlaceholder'
  | 'products.saveDraft'
  | 'products.submitReview'
  | 'products.returnDraft'
  | 'products.approve'
  | 'products.publish'
  | 'products.void'
  | 'products.exportDocx'
  | 'products.exportPdf'
  | 'products.loadFailed'
  | 'products.actionFailed'
  | 'delivery.openProduct'
  | 'card.draftWithRisk'
  | 'card.draftWithRiskPrompt'
  | 'card.draftFailed'
  | 'products.loading'
  | 'products.loadingDetail'
  | 'products.detailFailed'
  | 'products.mapFailed'
  | 'products.mapCaption'
  | 'products.unknown'
  | 'products.noFacts'
  | 'products.factUnavailable'
  | 'products.factOutcome'
  | 'products.factPlot'
  | 'products.factMaxTemp'
  | 'products.factWindow'
  | 'products.factStage'
  | 'products.factRun'
  | 'products.factMissing'
  | 'products.factConflict'
  | 'products.factDemo'
  | 'products.factUnassessed'
  | 'products.riskCritical'
  | 'products.riskNone'
  | 'products.riskConfirmed'
  | 'products.riskOverridden'
  | 'products.riskRejected'
  | 'products.saveBeforeReview'
  | 'products.beforeEdit'
  | 'products.afterEdit'
  | 'gov.tabKnowledge'
  | 'gov.tabArchive'
  | 'gov.tabRules'
  | 'gov.tabTemplates'
  | 'gov.excelTemplate'
  | 'gov.excelExport'
  | 'gov.excelImport'
  | 'gov.importOk'
  | 'gov.importBlocked'
  | 'gov.loadFailed'
  | 'gov.colPlot'
  | 'gov.colVariety'
  | 'gov.colParents'
  | 'gov.colSowing'
  | 'gov.colStage'
  | 'gov.ruleEnable'
  | 'gov.ruleDisable'
  | 'gov.ruleReplay'
  | 'gov.replayResult'
  | 'gov.tplRequired'
  | 'gov.paramDemonstration'
  | 'gov.paramVerified'
  | 'gov.applicableStages'
  | 'gov.viewThresholds'
  | 'gov.replaySource'
  | 'gov.loadSequence'
  | 'gov.sequenceRows'
  | 'gov.sequenceRange'
  | 'gov.editSequence'
  | 'gov.replayNeedsSequence'
  | 'gov.sequenceInvalid'
  | 'gov.replayStatusTriggered'
  | 'gov.replayStatusNotTriggered'
  | 'gov.replayStatusInsufficient'
  | 'gov.actionFailed'
  | 'gov.stationLabel'
  | 'gov.ruleVersion'
  | 'gov.editRule'
  | 'gov.editConditions'
  | 'gov.paramStatus'
  | 'gov.riskLevel'
  | 'gov.compareReplay'
  | 'gov.saveRule'
  | 'gov.cancelEdit'
  | 'gov.beforeEdit'
  | 'gov.afterEdit'
  | 'gov.conditionsInvalid'
  | 'gov.saveFailed'
  | 'gov.paramDemoOption'
  | 'gov.paramVerifiedOption'
  | 'gov.ruleFilterHazardAll'
  | 'gov.ruleFilterStatusAll'
  | 'gov.ruleFilterEnabled'
  | 'gov.ruleFilterDisabled'
  | 'gov.ruleEmpty'
  | 'gov.hazardHeatStress'
  | 'gov.hazardContinuousRain'
  | 'gov.hazardHighWind'
  | 'gov.hazardHeavyRain'
  | 'gov.hazardDrought'
  | 'gov.hazardEarlyFrost'
  | 'gov.hazardLowTemperature'
  | 'gov.hazardWindRainLodging'
  | 'gov.ruleLifecycleActive'
  | 'gov.ruleLifecyclePending'
  | 'gov.ruleLifecycleDisabled'
  | 'gov.ruleLifecycleDeprecated'
  | 'gov.ruleSupersedes'
  | 'gov.ruleActivatedMeta'
  | 'gov.ruleChangeReason'
  | 'gov.ruleSourceRef'
  | 'gov.ruleAssumptions'
  | 'gov.ruleAdvisory'
  | 'gov.ruleNewVersionLabel'
  | 'gov.ruleChangeReasonLabel'
  | 'gov.ruleVersionEditHint'
  | 'gov.ruleSaveAsNewVersion'
  | 'gov.ruleVersionCreated'
  | 'gov.ruleActivate'
  | 'gov.ruleActivateTitle'
  | 'gov.ruleActivateHint'
  | 'gov.ruleActivateReasonLabel'
  | 'gov.ruleActivateReasonPlaceholder'
  | 'gov.ruleActivateReasonRequired'
  | 'gov.ruleActivateConfirm'
  | 'gov.ruleActivatedNotice'
  | 'gov.ruleCreatedPendingHint'
  | 'gov.ruleAdd'
  | 'gov.ruleCreateTitle'
  | 'gov.ruleCreated'
  | 'gov.ruleSaved'
  | 'gov.ruleNameRequired'
  | 'gov.ruleNameLabel'
  | 'gov.ruleIdOptional'
  | 'gov.ruleHazardLabel'
  | 'gov.rulePriority'
  | 'gov.rulePriorityLabel'
  | 'gov.ruleRecommendations'
  | 'gov.ruleRecommendationsLabel'
  | 'gov.ruleReviewStatus'
  | 'gov.ruleThresholdSource'
  | 'gov.dslModeType'
  | 'gov.dslTypeConsecutiveHours'
  | 'gov.dslTypeWindowMax'
  | 'gov.dslTypeWindowMin'
  | 'gov.dslTypeWindowSum'
  | 'gov.dslTypeWindowMean'
  | 'gov.dslTypeConsecutiveDays'
  | 'gov.dslFieldLabel'
  | 'gov.dslOperatorLabel'
  | 'gov.dslValueLabel'
  | 'gov.dslMinHoursLabel'
  | 'gov.dslMaxGapHoursLabel'
  | 'gov.dslWindowHoursLabel'
  | 'gov.dslAggLabel'
  | 'gov.dslAggSum'
  | 'gov.dslAggMax'
  | 'gov.dslAggMin'
  | 'gov.dslAggMean'
  | 'gov.dslMinDaysLabel'
  | 'gov.dslMinHoursPerDayLabel'
  | 'gov.dslCompositeHint'
  | 'gov.dslTypeSameHourAll'
  | 'gov.dslTypeAllOf'
  | 'gov.dslTypeAnyOf'
  | 'gov.dslAddCondition'
  | 'gov.dslRemoveCondition'
  | 'gov.dslAdvancedJson'
  | 'workbench.meanHumidity'
  | 'gov.dslMinCoverageHoursLabel'
  | 'workbench.missingElements'
  | 'workbench.peakWind'
  | 'workbench.peakRain'
  | 'workbench.totalRain'
  | 'workbench.meanMoisture'
  | 'workbench.lowTemperature'
  | 'workbench.highTemperature'
  | 'workbench.stageMissing'
  | 'workbench.riskPendingData'
  | 'workbench.noRiskTriggered'
  | 'workbench.actionHeat'
  | 'workbench.actionRain'
  | 'workbench.actionWind'
  | 'workbench.actionDrought'
  | 'workbench.actionFrost'
  | 'workbench.actionReview'
  | 'workbench.riskConflict'
  | 'workbench.riskBasis'
  | 'workbench.assessmentId'
  | 'workbench.sixRiskHandoffPrompt'
  | 'archive.pageTitle'
  | 'archive.pageSubtitle'
  | 'archive.navTitle'
  | 'archive.onlyPending'
  | 'archive.stationPending'
  | 'archive.stationMissing'
  | 'archive.stageMissing'
  | 'archive.viewRisk'
  | 'archive.searchStation'
  | 'archive.stationUnselected'
  | 'archive.unknownStation'
  | 'gov.replaySourceSummary'
  | 'gov.sequenceLoading'
  | 'gov.sequenceTime'
  | 'gov.sequenceQuality'
  | 'gov.opAtLeast'
  | 'gov.opAbove'
  | 'gov.opAtMost'
  | 'gov.opBelow'
  | 'sourcePanel.title'
  | 'sourcePanel.empty'
  | 'sourcePanel.openCitationTitle'
  | 'sourcePanel.sourceOrg'
  | 'sourcePanel.sectionPath'
  | 'sourcePanel.chunkId'
  | 'sourcePanel.authoritative'
  | 'sourcePanel.unverified'
  | 'sourcePanel.recent'
  | 'gov.opEqual'
  | 'gov.joinAll'
  | 'gov.joinAny'
  | 'gov.summaryHours'
  | 'gov.summaryDays'
  | 'gov.summaryWindow'
  | 'gov.fieldTemperatureC'
  | 'gov.fieldTemperatureMaxC'
  | 'gov.fieldTemperatureMinC'
  | 'gov.fieldRelativeHumidityPct'
  | 'gov.fieldWindSpeedMs'
  | 'gov.fieldPrecipitationMm'
  | 'gov.fieldSoilMoisturePct'
  | 'gov.fieldSunshineHours'
  | 'gov.customRangeInvalid'
  | 'gov.addPlot'
  | 'gov.editPlot'
  | 'gov.manageStages'
  | 'gov.queryDateLabel'
  | 'gov.searchPlotsPlaceholder'
  | 'gov.archiveLoading'
  | 'gov.archiveEmpty'
  | 'gov.colArea'
  | 'gov.colStation'
  | 'gov.colHarvest'
  | 'gov.colActions'
  | 'gov.stageCountBadge'
  | 'gov.plotSaved'
  | 'gov.plotModalCreateTitle'
  | 'gov.plotModalEditTitle'
  | 'gov.plotIdLabel'
  | 'gov.plotNameLabel'
  | 'gov.townLabel'
  | 'gov.villageLabel'
  | 'gov.areaMuLabel'
  | 'gov.varietyLabel'
  | 'gov.enterpriseLabel'
  | 'gov.sowingDateLabel'
  | 'gov.harvestDateLabel'
  | 'gov.primaryStationLabel'
  | 'gov.sowingRatioLabel'
  | 'gov.femaleParentLabel'
  | 'gov.maleParentLabel'
  | 'gov.plotIdRequired'
  | 'gov.plotAreaInvalid'
  | 'gov.plotHarvestBeforeSowing'
  | 'gov.stagesPanelTitle'
  | 'gov.addStage'
  | 'gov.editStage'
  | 'gov.stagesLoading'
  | 'gov.stagesEmpty'
  | 'gov.stageCodeLabel'
  | 'gov.stageNameLabel'
  | 'gov.stageStartLabel'
  | 'gov.stageEndLabel'
  | 'gov.stageSourceLabel'
  | 'gov.stageReasonLabel'
  | 'gov.stageSaved'
  | 'gov.stageRequiredError'
  | 'gov.stageDateOrderError'
  | 'gov.stageCustomCode'
  | 'gov.stageSowing'
  | 'gov.stageEmergence'
  | 'gov.stageBooting'
  | 'gov.stageSeedling'
  | 'gov.stageJointing'
  | 'gov.stageTasseling'
  | 'gov.stagePollination'
  | 'gov.stageFilling'
  | 'gov.stageMaturity'
  | 'gov.sourceManualConfirmed'
  | 'gov.sourceFieldSurvey'
  | 'gov.sourceEstimated'
  | 'gov.revisionsTitle'
  | 'gov.revisionsEmpty'
  | 'gov.revActionCreate'
  | 'gov.revActionUpdate'
  | 'growth.archive'
  | 'growth.inherit'
  | 'growth.incomplete'
  | 'growth.plotLevel'
  | 'growth.remaining'
  | 'growth.export'
  | 'growth.chart'
  | 'growth.missingCount'
  | 'growth.sownArea'
  | 'growth.scope'
  | 'growth.reportScope'
  | 'growth.originAuto'
  | 'growth.season'
  | 'growth.stageBasis'
  | 'growth.askTown'
  | 'growth.askTransition'
  | 'growth.townPrompt'
  | 'growth.transitionPrompt'
  | 'growth.parent'
  | 'growth.overview'
  | 'growth.flower'
  | 'growth.female'
  | 'growth.male'
  | 'growth.town'
  | 'growth.towns'
  | 'growth.all'
  | 'growth.enterprise'
  | 'growth.variety'
  | 'growth.only'
  | 'growth.realData'
  | 'growth.monthDayFormat'
  | 'growth.sortMatch'
  | 'growth.matchOnly'
  | 'growth.statisticsSource'
  | 'growth.statsPermission'
  | 'growth.statsUnavailable'
  | 'growth.statsMismatch'
  | 'growth.openDisaster'
  | 'growth.disasterPending'
  | 'growth.handoffContext'
  | 'growth.reminderHint'
  | 'growth.play'
  | 'growth.pause'
  | 'growth.today'
  | 'growth.demo'
  | 'growth.mock'
  | 'growth.forecast'
  | 'growth.obs'
  | 'growth.list'
  | 'growth.reminders'
  | 'growth.next'
  | 'growth.done'
  | 'growth.handle'
  | 'growth.undo'
  | 'growth.missing'
  | 'growth.pending'
  | 'growth.good'
  | 'growth.risk'
  | 'growth.unknown'
  | 'growth.not_sown'
  | 'growth.sowing_unconfirmed'
  | 'growth.harvested'
  | 'growth.fallow'
  | 'growth.back'
  | 'growth.summary'
  | 'growth.records'
  | 'growth.risks'
  | 'growth.weather'
  | 'growth.riskHelp'
  | 'growth.plot'
  | 'growth.mu'
  | 'growth.count'
  | 'growth.area'
  | 'growth.progress'
  | 'growth.official'
  | 'growth.breakdown'
  | 'growth.report'
  | 'growth.planned'
  | 'growth.sown'
  | 'growth.origin'
  | 'growth.note'
  | 'growth.reason'
  | 'growth.confirmReason'
  | 'growth.confirm'
  | 'growth.seen'
  | 'growth.onset'
  | 'growth.percent'
  | 'growth.flower_start'
  | 'growth.flower_end'
  | 'growth.stage'
  | 'growth.mode'
  | 'growth.save'
  | 'growth.saved'
  | 'growth.refresh'
  | 'growth.loading'
  | 'growth.empty'
  | 'growth.history'
  | 'growth.import'
  | 'growth.template'
  | 'growth.badFile'
  | 'growth.date'
  | 'growth.mapError'
  | 'growth.pollen'
  | 'growth.silk'
  | 'growth.overlap'
  | 'growth.delta'
  | 'growth.advice'
  | 'growth.evidence'
  | 'growth.rules'
  | 'growth.ruleHelp'
  | 'growth.male_delay'
  | 'growth.pollenOffset'
  | 'growth.silkOffset'
  | 'growth.window'
  | 'growth.minimum'
  | 'growth.quick'
  | 'growth.prompt'
  | 'growth.draft'
  | 'growth.draftPrompt'
  | 'growth.version'
  | 'growth.adjust'
  | 'growth.confirmLabel'
  | 'growth.pendingData'
  | 'growth.readOnly'
  | 'growth.legend'
  | 'growth.nonseason'
  | 'growth.filters'
  | 'growth.clearFilters'
  | 'growth.dataActions'
  | 'growth.kpiInField'
  | 'growth.kpiDominant'
  | 'growth.kpiImminent'
  | 'growth.kpiIncomplete'
  | 'growth.daysUnit'
  | 'growth.daysLater'
  | 'growth.plotsUnit'
  | 'growth.sownLabel'
  | 'growth.overlapWindow'
  | 'growth.overlapShort'
  | 'growth.deltaShort'
  | 'growth.silkMinusPollen'
  | 'growth.noIntervals'
  | 'growth.status'
  | 'growth.currentDay'
  | 'growth.platformSown'
  | 'growth.officialSown'
  | 'growth.sowingCompare'
  | 'growth.stageMix'
  | 'growth.editNotice'
  | 'growth.newObservation'
  | 'growth.cancel'
  | 'growth.overlapShortUnit'
  | 'growth.stageStats'
  | 'growth.stageMatch'
  | 'growth.overlapWeather'
  | 'growth.wxActual'
  | 'growth.wxForecast'
  | 'growth.wxrisk'
  | 'growth.wxwatch'
  | 'growth.wxunknown'
  | 'growth.wxclear'
  | 'growth.wxMissing'
  | 'growth.wxBasis'
  | 'growth.wxCoverage'
  | 'growth.wxHeat'
  | 'growth.wxRain'
  | 'growth.wxHot'
  | 'growth.wxDates'
  | 'growth.wxStart'
  | 'growth.wxArchive'
  | 'growth.wxScope'
  | 'growth.wxTown'
  | 'growth.wxSow'
  | 'growth.wxSowRisk'
  | 'growth.wxSowOk'
  | 'growth.wxArea'
  | 'growth.wxDraft'
  | 'growth.wxLimits'
  | 'growth.limit_heat'
  | 'growth.limit_minimum'
  | 'growth.limit_mean'
  | 'growth.limit_cold'
  | 'growth.limit_wind'
  | 'growth.limit_humidity'
  | 'growth.limit_wet'
  | 'growth.limit_dry'
  | 'growth.limit_rain'
  | 'growth.limit_five_day_rain'
  | 'growth.departureEarly'
  | 'growth.departureLate'
  | 'growth.departureNormal'
  | 'growth.offSeasonTitle'
  | 'growth.offSeasonDesc'
  | 'growth.jumpDemoSeason'
  | 'growth.annualGuideLabel'
  | 'growth.normalPeriod'
  | 'growth.coreRisks'
  | 'growth.serviceFocus'
  | 'growth.requiredMaterials'
  | 'growth.targetUsers'
  | 'growth.stageDistTitle'
  | 'growth.kpiFlowerRisk'
  | 'growth.currentStageBadge'
  | 'growth.openFlowerDetail'
  | 'growth.flowerPlainMissing'
  | 'growth.flowerPlainZero'
  | 'growth.flowerPlainOverlap'
  | 'growth.flowerGapDays'
  | 'growth.clusterDominant'
  | 'growth.clusterRiskAlert'
  | 'growth.clusterShiftAlert'
  | 'growth.annualPlanTitle'
  | 'growth.annualPlanSubtitle'
  | 'growth.leafStage'
  | 'growth.thresholdSummary'
  | 'growth.editPlan'
  | 'growth.savePlan'
  | 'growth.seasonTrackLabel'
  | 'growth.viewSpatial'
  | 'growth.viewGantt'
  | 'growth.viewFlowering'
  | 'growth.viewTowns'
  | 'growth.collapsePanel'
  | 'growth.expandPanel'
  | 'growth.resizePanel'
  | 'growth.searchPlots'
  | 'growth.aiAssist'
  | 'growth.aiPromptSpatial'
  | 'growth.aiPromptGantt'
  | 'growth.aiPromptFlowering'
  | 'growth.aiPromptTowns'
  | 'growth.sourceFieldObserved'
  | 'growth.sourceManualVerified'
  | 'growth.sourceOnsetConfirmed'
  | 'growth.sourceCalendarEstimated'
  | 'growth.sourcePlanReference'
  | 'growth.removeFilter'
  | 'growth.scopeBeforeFilters'
  | 'growth.weatherMissing'
  | 'growth.flowerNoOverlap'
  | 'growth.flowerMissingWindow'
  | 'growth.flowerScopeHint'
  | 'growth.ganttMonth'
  | 'growth.ganttRecent'
  | 'growth.ganttSeason'
  | 'growth.ganttAll'
  | 'growth.ganttRange'
  | 'growth.ganttSeasonHint'
  | 'growth.ganttMonthHint'
  | 'growth.ganttFullHint'
  | 'growth.sourceDailyArchive'
  | 'growth.sourceHourlyObs'
  | 'growth.sourceStationForecast'
  | 'growth.sourcePlotForecast'
  | 'growth.missingElements'
  | 'growth.analysisBaseline'
  | 'growth.updateBaseline'
  | 'growth.weatherStation'
  | 'growth.chooseStation'
  | 'growth.weatherTracks'
  | 'growth.heat10'
  | 'growth.dailyEvidence'
  | 'growth.riskDays'
  | 'growth.clearDays'
  | 'growth.watchDays'
  | 'growth.missingDays'
  | 'growth.riskLevel'
  | 'growth.unconfiguredRisk'
  | 'growth.exportPatrol'
  | 'growth.pinScope'
  | 'growth.brushScope'
  | 'growth.clearScope'
  | 'growth.brushSelect'
  | 'growth.sortFlowering'
  | 'growth.sortRisk'
  | 'growth.sortOverlap'
  | 'growth.sortDifference'
  | 'growth.sortMissing'
  | 'growth.sortTown'
  | 'growth.dailyCountsHint'
  | 'growth.archiveMissingHint'
  | 'growth.analysisRetry'
  | 'growth.analysisLoading'
  | 'growth.locator'
  | 'growth.inspectDay'
  | 'growth.thresholds'
  | 'growth.forecastIssue'
  | 'growth.analysisVersion'
  | 'growth.endpointObserved'
  | 'growth.baselineMismatch'
  | 'growth.flower_risk_days_warn'
  | 'growth.flower_risk_days_high'
  | 'growth.flower_clear_days_min'
  | 'growth.brushPlots'
  | 'growth.heatUnit'
  | 'growth.analysisSettings'
  | 'growth.noAssociatedStation'
  | 'growth.sourceMissing'
  | 'growth.ganttTitle'
  | 'growth.ganttSubtitle'
  | 'growth.ganttShowReference'
  | 'growth.ganttCollapseAll'
  | 'growth.ganttExpandAll'
  | 'growth.ganttClickInspect'
  | 'growth.ganttSharedRefHint'
  | 'growth.floweringTitle'
  | 'growth.floweringSubtitle'
  | 'growth.flowerOutcomeLabel'
  | 'growth.flowerOutcomePending'
  | 'growth.flowerWxRiskLabel'
  | 'growth.flowerMatchLabel'
  | 'growth.flowerDailyPendingHint'
  | 'growth.townsTitle'
  | 'growth.townsTabOverview'
  | 'growth.townsTabWeather'
  | 'growth.townRiskCol'
  | 'growth.townLeadPrefix'
  | 'growth.townRiskTag'
  | 'growth.townImminentTag'
  | 'growth.townAllNormal'
  | 'growth.exportTowns'
  | 'growth.exportStageStats'
  | 'growth.allTowns'
  | 'growth.searchStagePlot'
  | 'growth.statsAsOf'
  | 'growth.statsUnavailableSummary'
  | 'growth.statsRowSummary'
  | 'growth.statsPagePrev'
  | 'growth.statsPageNext'
  | 'growth.statsEmptyFilter'
  | 'growth.statsBasisLabel'
  | 'growth.townsSubtitle'
  | 'growth.townsDrillAction'
  | 'growth.plotCountMeta'
  | 'growth.searchKeyword'
  | 'growth.guideToggle'
  | 'growth.sourceShortObserved'
  | 'growth.sourceShortVerified'
  | 'growth.sourceShortOnset'
  | 'growth.sourceShortCalendar'
  | 'growth.sourceShortPlan'
  | 'growth.sourceShortMissing'
  | 'growth.legendStyleLabel'
  | 'growth.weatherTemp'
  | 'growth.weatherRain'
  | 'growth.weatherToggle'
  | 'growth.noFutureForecast'
  | 'growth.obsDate'
  | 'growth.cancelEdit'
  | 'growth.weatherBoardShort'
  | 'growth.stageWeatherShort'
  | 'growth.heatShort'
  | 'growth.rainShort'
  | 'growth.hotDaysShort'
  | 'growth.evOverlap'
  | 'growth.evRisk'
  | 'growth.evClear'
  | 'growth.evMissing'
  | 'growth.evMissingShort'
  | 'growth.elem_tmax'
  | 'growth.elem_tmin'
  | 'growth.elem_tmean'
  | 'growth.elem_cold'
  | 'growth.elem_rain'
  | 'growth.elem_five_day_rain'
  | 'growth.elem_wind'
  | 'growth.elem_humidity'
  | 'growth.elem_soil_moisture'
  | 'growth.reminderExpected'
  | 'growth.reminderDaysRemaining'
  | 'growth.reminderToday'
  | 'growth.reminderBasisLabel'
  | 'growth.reminderBasisCalendar'
  | 'growth.reminderBasisManual'
  | 'growth.reminderBasisPlan'
  | 'growth.reminderRisksLabel'
  | 'growth.reminderFocusLabel'
  | 'growth.reminderStatusLabel'
  | 'growth.reminderPending'
  | 'growth.includedPlotsScope'
  | 'growth.townStageAreaCol'
  | 'growth.townImminentAreaCol'
  | 'growth.townWatchScopeNote'
  | 'gov.landIdle'
  | 'gov.landPlanted'
  | 'gov.tplAdd'
  | 'gov.tplEdit'
  | 'gov.tplLoading'
  | 'gov.tplEmpty'
  | 'gov.tplSelectHint'
  | 'gov.tplReportType'
  | 'gov.tplStatus'
  | 'gov.tplStatusEffective'
  | 'gov.tplStatusDraft'
  | 'gov.tplStatusDisabled'
  | 'gov.tplVariablesTitle'
  | 'gov.tplVarKey'
  | 'gov.tplVarLabel'
  | 'gov.tplVarDefault'
  | 'gov.tplVarRequired'
  | 'gov.tplVarOptional'
  | 'gov.tplAddVar'
  | 'gov.tplRemove'
  | 'gov.tplSectionsTitle'
  | 'gov.tplSectionCode'
  | 'gov.tplSectionTitle'
  | 'gov.tplSectionBody'
  | 'gov.tplAddSection'
  | 'gov.tplMoveUp'
  | 'gov.tplMoveDown'
  | 'gov.tplPreviewTitle'
  | 'gov.tplPreviewMissing'
  | 'gov.tplPreviewPlaceholder'
  | 'gov.tplCreateTitle'
  | 'gov.tplIdLabel'
  | 'gov.tplVersionLabel'
  | 'gov.tplNameLabel'
  | 'gov.tplSaved'
  | 'gov.tplValidationName'
  | 'gov.tplValidationSections'
  | 'gov.tplValidationVars'
  | 'gov.tplSectionSummary'
  | 'unit.windSpeed'
  | 'unit.precipitation'
  | 'layer.button'
  | 'plot.stationShort'
  | 'plot.forecastShort'
  | 'plot.riskShort'
  | 'map.zoomIn'
  | 'map.zoomOut'
  | 'map.resetView'
  | 'grid.loadFailed'
  | 'grid.windLoadFailed'
  | 'risk.loadFailed'
  | 'panel.obsLoadFailed'
  | 'panel.obsBadge'
  | 'panel.fcstBadge'
  | 'layer.sectionBaseMap'
  | 'layer.sectionMetrics'
  | 'layer.sectionOverlays'
  | 'layer.sectionGridExtras'
  | 'layer.sectionClipRegion'
  | 'workbench.pullUpDetails'
  | 'workbench.collapseDetails'
  | 'workbench.expandSheet'
  | 'workbench.restoreSheet'
  | 'workbench.clearSearch'
  | 'legend.stations'
  | 'legend.plots'
  | 'panel.collapse'
  | 'panel.expandChart'
  | 'panel.riskPeak24h'
  | 'module.placeholderBadge'
  | 'module.placeholderScopeLabel'
  | 'module.placeholderHint'
  | 'module.growthMonitor.navTitle'
  | 'module.growthMonitor.pageTitle'
  | 'module.growthMonitor.pageSubtitle'
  | 'module.growthMonitor.scope'
  | 'module.disasterAssess.navTitle'
  | 'module.disasterAssess.pageTitle'
  | 'module.disasterAssess.pageSubtitle'
  | 'module.disasterAssess.scope'
  | 'module.farmingGuide.navTitle'
  | 'module.farmingGuide.pageTitle'
  | 'module.farmingGuide.pageSubtitle'
  | 'module.farmingGuide.scope'
  | 'products.tabReview'
  | 'products.tabStageAnalysis'
  | 'products.tabMaterialGen'
  | 'products.tabHistoryArchive'
  | 'products.tabServiceStats'
  | 'products.stageAnalysis.subtitle'
  | 'products.stageAnalysis.scope'
  | 'products.materialGen.subtitle'
  | 'products.materialGen.scope'
  | 'products.historyArchive.subtitle'
  | 'products.historyArchive.scope'
  | 'products.serviceStats.subtitle'
  | 'products.serviceStats.scope'
  | 'config.navTitle'
  | 'config.pageTitle'
  | 'config.pageSubtitle'
  | 'config.tabArchive'
  | 'config.tabKnowledge'
  | 'config.tabRules'
  | 'config.tabTemplates'
  | 'config.tabAnnualPlan'
  | 'config.tabServiceTargets'
  | 'config.tabChannels'
  | 'config.annualPlan.subtitle'
  | 'config.annualPlan.scope'
  | 'config.serviceTargets.subtitle'
  | 'config.serviceTargets.scope'
  | 'config.channels.subtitle'
  | 'config.channels.scope'
  | 'collab.audienceGroupLabel'
  | 'collab.audienceMeteorology'
  | 'collab.audienceAgriculture'
  | 'collab.audienceGrower'
  | 'collab.pinnedContextLabel'
  | 'collab.candidateContextLabel'
  | 'collab.globalContextLabel'
  | 'collab.attachCandidate'
  | 'collab.dismissCandidate'
  | 'collab.unbindContext'
  | 'collab.switchToCurrentPage'
  | 'collab.quickProductCheck'
  | 'collab.quickProductCheckPrompt'
  | 'collab.quickProductGrower'
  | 'collab.quickProductGrowerPrompt'
  | 'collab.quickProductDeriveAgri'
  | 'collab.quickProductDeriveAgriPrompt'
  | 'collab.quickWeatherExplain'
  | 'collab.quickWeatherExplainPrompt'
  | 'collab.quickWeatherDraft'
  | 'collab.quickWeatherDraftPrompt'
  | 'proposal.cardTitle'
  | 'proposal.metaSummary'
  | 'proposal.statusPending'
  | 'proposal.statusStaged'
  | 'proposal.statusSaved'
  | 'proposal.statusRejected'
  | 'proposal.statusStale'
  | 'proposal.openInReview'
  | 'proposal.reject'
  | 'proposal.stageToEditor'
  | 'proposal.overwriteLocalAndStage'
  | 'proposal.forceAdoptWithoutBaseline'
  | 'proposal.copySuggestion'
  | 'proposal.copied'
  | 'proposal.currentEditorLabel'
  | 'proposal.aiSuggestedLabel'
  | 'proposal.localConflictWarn'
  | 'proposal.missingBaselineWarn'
  | 'proposal.staleWarn'
  | 'proposal.stagedNotice'
  | 'proposal.savedNotice'
  | 'products.aiPolish'
  | 'products.aiFactCheck'
  | 'products.aiGrowerTone'
  | 'products.aiPolishPrompt'
  | 'products.aiFactCheckPrompt'
  | 'products.aiGrowerTonePrompt'
  | 'products.deriveAgriculture'
  | 'products.deriveGrower'
  | 'products.derivePrompt'
  | 'products.derivedFrom'
  | 'products.localDraftRecovered'
  | 'products.localDraftStale'
  | 'products.discardLocalDraft'
  | 'products.remoteUpdatedBanner'
  | 'products.reloadServerVersion'
  | 'products.unsavedBadge'
  | 'disaster.workspaceTabsLabel'
  | 'disaster.workspace.monitoring'
  | 'disaster.workspace.events'
  | 'disaster.viewTabsLabel'
  | 'disaster.view.map'
  | 'disaster.view.list'
  | 'disaster.view.towns'
  | 'disaster.runScan'
  | 'disaster.scanning'
  | 'disaster.noScansOption'
  | 'disaster.scenarioClockBadge'
  | 'disaster.forecast15dNotice'
  | 'disaster.crossStageBadge'
  | 'disaster.approachingUnconfigured'
  | 'disaster.filter.batch'
  | 'disaster.filter.track'
  | 'disaster.filter.forecastWindow'
  | 'disaster.filter.obsWindow'
  | 'disaster.filter.hazard'
  | 'disaster.filter.town'
  | 'disaster.filter.level'
  | 'disaster.filter.landStatus'
  | 'disaster.filter.allOption'
  | 'disaster.track.all'
  | 'disaster.track.forecast'
  | 'disaster.track.observation'
  | 'disaster.window.fc72'
  | 'disaster.window.fc168'
  | 'disaster.window.fc360'
  | 'disaster.window.obs24'
  | 'disaster.window.obs72'
  | 'disaster.window.obs168'
  | 'disaster.hazard.heat_stress'
  | 'disaster.hazard.low_temperature'
  | 'disaster.hazard.early_frost'
  | 'disaster.hazard.continuous_rain'
  | 'disaster.hazard.heavy_rain'
  | 'disaster.hazard.high_wind'
  | 'disaster.hazard.wind_rain_lodging'
  | 'disaster.hazard.drought'
  | 'disaster.level.critical'
  | 'disaster.level.high'
  | 'disaster.level.moderate'
  | 'disaster.level.low'
  | 'disaster.level.none'
  | 'disaster.level.insufficient'
  | 'disaster.level.preSowing'
  | 'disaster.level.notApplicable'
  | 'disaster.tier.exceeded'
  | 'disaster.tier.met'
  | 'disaster.tier.approaching'
  | 'disaster.tier.notMet'
  | 'disaster.tier.insufficient'
  | 'disaster.land.sown'
  | 'disaster.land.notSown'
  | 'disaster.land.sowingUnconfirmed'
  | 'disaster.land.harvested'
  | 'disaster.land.fallow'
  | 'disaster.scanStatus.pending'
  | 'disaster.scanStatus.running'
  | 'disaster.scanStatus.completed'
  | 'disaster.scanStatus.partial'
  | 'disaster.scanStatus.failed'
  | 'disaster.scanStatus.timedOut'
  | 'disaster.scanStatus.cancelled'
  | 'disaster.map.legendLabel'
  | 'disaster.map.hazardCountBadge'
  | 'disaster.list.observationTitle'
  | 'disaster.list.observationHint'
  | 'disaster.list.forecastTitle'
  | 'disaster.list.forecastHint'
  | 'disaster.list.emptyTrack'
  | 'disaster.col.plot'
  | 'disaster.col.stage'
  | 'disaster.col.hazard'
  | 'disaster.col.levelTier'
  | 'disaster.col.metric'
  | 'disaster.col.window'
  | 'disaster.col.actions'
  | 'disaster.action.inspect'
  | 'disaster.action.openFarming'
  | 'disaster.action.draftBrief'
  | 'disaster.filter.scenario'
  | 'disaster.scenario.liveOption'
  | 'disaster.scenario.panoramicTag'
  | 'disaster.scenario.singleTag'
  | 'disaster.warning.barLabel'
  | 'disaster.warning.countBadge'
  | 'disaster.warning.mockBadge'
  | 'disaster.warning.granularityHint'
  | 'disaster.warning.granularityNotice'
  | 'disaster.warning.draftAction'
  | 'disaster.warning.drafted'
  | 'disaster.warning.expand'
  | 'disaster.warning.collapse'
  | 'disaster.warning.areaLabel'
  | 'disaster.warning.timeLabel'
  | 'disaster.warning.affectedPlots'
  | 'disaster.warning.noStageData'
  | 'disaster.warning.loadFailed'
  | 'disaster.warning.severity.red'
  | 'disaster.warning.severity.orange'
  | 'disaster.warning.severity.yellow'
  | 'disaster.warning.severity.blue'
  | 'disaster.warning.severity.unknown'
  | 'disaster.warning.mockPromptTag'
  | 'disaster.warning.draftPrompt'
  | 'disaster.brief.draftPrompt'
  | 'disaster.action.openGrowth'
  | 'disaster.inspector.ariaLabel'
  | 'disaster.inspector.title'
  | 'disaster.inspector.empty'
  | 'disaster.inspector.area'
  | 'disaster.inspector.noAssessments'
  | 'disaster.inspector.triggeredSummary'
  | 'disaster.placeholder.towns'
  | 'disaster.placeholder.events'
  | 'disaster.placeholder.inspectorDetail'
  | 'disaster.error.loadScan'
  | 'disaster.error.runScan'
  | 'disaster.error.serviceUnavailable'
  | 'disaster.retryFailed'
  | 'disaster.retryingFailed'
  | 'disaster.error.retryFailed'
  | 'disaster.towns.policyHint'
  | 'disaster.towns.observationTitle'
  | 'disaster.towns.forecastTitle'
  | 'disaster.towns.empty'
  | 'disaster.towns.colTown'
  | 'disaster.towns.colHighest'
  | 'disaster.towns.colTotal'
  | 'disaster.towns.colAssessed'
  | 'disaster.towns.colUnassessed'
  | 'disaster.towns.colPreSowing'
  | 'disaster.towns.colNotApplicable'
  | 'disaster.towns.colHazards'
  | 'disaster.towns.colStages'
  | 'disaster.towns.exportMap'
  | 'disaster.towns.exportingMap'
  | 'disaster.towns.exportError'
  | 'disaster.towns.exportNoData'
  | 'disaster.towns.downloadMap'
  | 'disaster.towns.closePreview'
  | 'disaster.towns.plotCountUnit'
  | 'disaster.towns.mapTitle'
  | 'disaster.inspector.tabCurrent'
  | 'disaster.inspector.tabHistory'
  | 'disaster.inspector.tabsLabel'
  | 'disaster.inspector.station'
  | 'disaster.inspector.variety'
  | 'disaster.inspector.landStatus'
  | 'disaster.inspector.loadingDetail'
  | 'disaster.inspector.loadDetailError'
  | 'disaster.inspector.demoParamNotice'
  | 'disaster.inspector.missingElements'
  | 'disaster.inspector.rulesHeading'
  | 'disaster.inspector.noRules'
  | 'disaster.inspector.peak'
  | 'disaster.inspector.durationHours'
  | 'disaster.inspector.durationDays'
  | 'disaster.inspector.sourceRef'
  | 'disaster.inspector.assumptions'
  | 'disaster.inspector.advisory'
  | 'disaster.inspector.archiveHeading'
  | 'disaster.inspector.archiveUri'
  | 'disaster.inspector.archiveNone'
  | 'disaster.inspector.reviewHeading'
  | 'disaster.inspector.reviewStatus'
  | 'disaster.inspector.overrideLevel'
  | 'disaster.inspector.reviewComment'
  | 'disaster.inspector.reviewCommentPlaceholder'
  | 'disaster.inspector.submitReview'
  | 'disaster.inspector.submittingReview'
  | 'disaster.inspector.reviewSaved'
  | 'disaster.inspector.reviewError'
  | 'disaster.inspector.overrideRequired'
  | 'disaster.inspector.reviewHistory'
  | 'disaster.inspector.noReviewHistory'
  | 'disaster.inspector.historyEmpty'
  | 'disaster.inspector.historyLoading'
  | 'disaster.inspector.historyError'
  | 'disaster.inspector.historyRefresh'
  | 'disaster.inspector.viewingHistorical'
  | 'disaster.proof.provenTriggered'
  | 'disaster.proof.provenNotTriggered'
  | 'disaster.proof.insufficient'
  | 'disaster.review.unreviewed'
  | 'disaster.review.confirmed'
  | 'disaster.review.overridden'
  | 'disaster.review.originalLevel'
  | 'disaster.review.rejected'
  | 'disaster.action.registerEvent'
  | 'disaster.action.registeringEvent'
  | 'disaster.events.defaultTriggerTitle'
  | 'disaster.events.defaultWarningTitle'
  | 'disaster.eventStatus.pending_verification'
  | 'disaster.eventStatus.verifying'
  | 'disaster.eventStatus.verified'
  | 'disaster.eventStatus.assessed'
  | 'disaster.eventStatus.closed'
  | 'disaster.eventStatus.dismissed'
  | 'disaster.eventSource.scan'
  | 'disaster.eventSource.warning'
  | 'disaster.eventSource.manual'
  | 'disaster.verifyStatus.pending'
  | 'disaster.verifyStatus.confirmed_affected'
  | 'disaster.verifyStatus.not_affected'
  | 'disaster.severity.none'
  | 'disaster.severity.light'
  | 'disaster.severity.moderate'
  | 'disaster.severity.severe'
  | 'disaster.events.ledgerTitle'
  | 'disaster.events.filterStatus'
  | 'disaster.events.filterHazard'
  | 'disaster.events.newManual'
  | 'disaster.events.cancelNew'
  | 'disaster.events.createSubmit'
  | 'disaster.events.creating'
  | 'disaster.events.fieldTitle'
  | 'disaster.events.fieldTitlePlaceholder'
  | 'disaster.events.fieldHazard'
  | 'disaster.events.fieldNote'
  | 'disaster.events.fieldNotePlaceholder'
  | 'disaster.events.fieldPlots'
  | 'disaster.events.titleRequired'
  | 'disaster.events.emptyLedger'
  | 'disaster.events.loadingList'
  | 'disaster.events.loadingDetail'
  | 'disaster.events.selectPrompt'
  | 'disaster.events.plotProgress'
  | 'disaster.events.affectedAreaSummary'
  | 'disaster.events.productBadge'
  | 'disaster.events.refresh'
  | 'disaster.events.errorLoad'
  | 'disaster.events.errorCreate'
  | 'disaster.verify.sectionTitle'
  | 'disaster.verify.statusLabel'
  | 'disaster.verify.updateStatus'
  | 'disaster.verify.statusUpdated'
  | 'disaster.verify.evidenceTitle'
  | 'disaster.verify.evidenceEmpty'
  | 'disaster.verify.summaryConfirmedPlots'
  | 'disaster.verify.summaryConfirmedArea'
  | 'disaster.verify.summaryTotalArea'
  | 'disaster.verify.muUnit'
  | 'disaster.verify.plotCountUnit'
  | 'disaster.verify.addPlotLabel'
  | 'disaster.verify.addPlotPlaceholder'
  | 'disaster.verify.addPlotBtn'
  | 'disaster.verify.emptyPlots'
  | 'disaster.verify.fieldStatus'
  | 'disaster.verify.fieldArea'
  | 'disaster.verify.areaCapHint'
  | 'disaster.verify.areaExceedsError'
  | 'disaster.verify.areaNegativeError'
  | 'disaster.verify.fieldSeverity'
  | 'disaster.verify.fieldNotes'
  | 'disaster.verify.fieldNotesPlaceholder'
  | 'disaster.verify.savePlot'
  | 'disaster.verify.savingPlot'
  | 'disaster.verify.removePlot'
  | 'disaster.verify.plotSaved'
  | 'disaster.verify.plotRemoved'
  | 'disaster.verify.verifiedMeta'
  | 'disaster.verify.unverifiedMeta'
  | 'disaster.verify.revisionTrail'
  | 'disaster.verify.errorSave'
  | 'disaster.draft.sectionTitle'
  | 'disaster.draft.generateBtn'
  | 'disaster.draft.regenerateBtn'
  | 'disaster.draft.generating'
  | 'disaster.draft.generatedAt'
  | 'disaster.draft.autoGroupTitle'
  | 'disaster.draft.autoGroupHint'
  | 'disaster.draft.autoEmpty'
  | 'disaster.draft.manualGroupTitle'
  | 'disaster.draft.manualPreserveHint'
  | 'disaster.draft.section4Label'
  | 'disaster.draft.section4Placeholder'
  | 'disaster.draft.section5Label'
  | 'disaster.draft.section5Placeholder'
  | 'disaster.draft.saveManualBtn'
  | 'disaster.draft.savingManual'
  | 'disaster.draft.manualSaved'
  | 'disaster.draft.forecastGroupTitle'
  | 'disaster.draft.needsReviewBadge'
  | 'disaster.draft.forecastEmpty'
  | 'disaster.draft.originAuto'
  | 'disaster.draft.originManual'
  | 'disaster.draft.originForecast'
  | 'disaster.draft.submitBtn'
  | 'disaster.draft.submitting'
  | 'disaster.draft.manualRequiredError'
  | 'disaster.draft.submitSuccess'
  | 'disaster.draft.openProductBtn'
  | 'disaster.draft.errorDraft'
  | 'disaster.draft.errorSubmit'

/** English agricultural scene messages. */
export const en: Record<SceneKey, string> = {
  'analysis.loading': 'Preparing analysis…',
  'analysis.unavailable': 'Analysis result is unavailable',
  'analysis.csv': 'Download CSV',
  'analysis.png': 'Save chart as PNG',
  'analysis.chart': 'Analysis chart',
  'analysis.table': 'Analysis table',
  'analysis.map': 'Map',
  'analysis.locate': 'Locate',
  'analysis.missing': 'Missing',
  'analysis.empty': 'No matching rows',
  'analysis.pages': 'Table pages',
  'analysis.previous': 'Previous',
  'analysis.next': 'Next',
  'analysis.sources': 'Sources and limitations',
  'delivery.latest': 'Downloads use the current server version. Review and publish in the product workbench.',
  'delivery.previewUnavailable': 'The saved result has no draft body. View the current document through download.',
  'delivery.word': 'Download current Word',
  'delivery.pdf': 'Download current PDF',
  'delivery.busy': 'Exporting…',
  'delivery.failed': 'Export failed. Try again',
  'delivery.retry': 'Retry',
  'delivery.preview': 'Preview draft',
  'delivery.review': 'Draft · Requires human review',
  'delivery.unavailable': 'Product result is unavailable',
  'delivery.workbench': 'Open product workbench',
  'plot.search': 'Search plots, areas or enterprises', 'plot.noMatches': 'No matching plots',
  'plot.location': 'Location', 'plot.area': 'Area', 'plot.mu': 'mu', 'plot.crop': 'Crop', 'plot.station': 'Associated station', 'plot.enterprise': 'Enterprise',
  'plot.stationAction': 'View station', 'plot.forecastAction': 'View forecast', 'plot.riskAction': 'Assess risks',
  'plot.stationPrompt': 'Call get_plot_details for plot {plot}, then get_station_observations for its associated station {station}.',
  'plot.forecastPrompt': 'Call get_plot_details for plot {plot}, then get_weather_forecast for its next 72 hours.',
  'plot.riskPrompt': 'Call evaluate_agri_risk for plot {plot} over the next 72 hours across all applicable hazards and generate an official thematic map. Report the matched rules, evidence, and demonstration threshold notice.',
  'case.loading': 'Searching cases…', 'case.failed': 'Case request failed', 'case.unavailable': 'Case details are unavailable',
  'case.searchTitle': 'Historical cases', 'case.mock': 'Simulated', 'case.empty': 'No matching cases',
  'case.matches': 'Matched filters', 'case.noFilters': 'None specified', 'case.missing': 'Missing information',
  'case.noneRecorded': 'None listed', 'case.viewEvidence': 'View evidence', 'case.source': 'Source', 'case.fullText': 'Full text',
  'case.stagePollination': 'Tasseling and silking', 'case.stageSeedling': 'Seedling', 'case.stageFilling': 'Grain filling', 'case.stageMaturity': 'Maturity',
  'case.hazardHeat': 'Heat', 'case.hazardCold': 'Low temperature', 'case.hazardWindRain': 'Wind and rain lodging',
  'case.weather': 'Weather summary', 'case.maximum': 'Maximum temperature', 'case.minimum': 'Minimum temperature', 'case.duration': 'Event duration', 'case.soil': 'Soil water', 'case.wind': 'Maximum wind', 'case.rain': 'Rainfall', 'case.classification': 'Stage / hazard',
  'case.period': 'Period', 'case.parents': 'Male / female parent', 'case.unknown': 'Unknown', 'case.impact': 'Observed impact',
  'case.recommended': 'Recommended', 'case.executed': 'Executed', 'case.outcome': 'Outcome', 'case.limitations': 'Limitations',
  'row.title': 'Scene',
  'row.weatherTitle': 'Weather',
  'row.unknown': 'Unknown action',
  'panel.title': 'Map',
  'panel.guideDescription': 'View agricultural stations and plots on the map, with weather charts beside the conversation.',
  'panel.leafletMissing': 'The map could not load. Refresh the page or check that the local Leaflet files are installed.',
  'panel.status': 'Latest:',
  'panel.idle': 'idle',
  'panel.weatherTitle': 'Weather charts',
  'panel.noData': 'No chart data for the latest tool result.',
  'panel.offline': 'This station is offline — no readings to show.',
  'panel.close': 'Close',
  'panel.expand': 'Expand / collapse',
  'panel.reopenChart': 'Show weather chart',
  'panel.analyze': 'Analyze in chat',
  'panel.analyzing': 'Analyzing…',
  'panel.analyzeFailed': 'Could not reach the session.',
  'panel.analyzePrompt': 'Analyze the {metrics} readings of {station} over {window} and give farming advice.',
  'panel.metricSeparator': ', ',
  'panel.noteLabel': 'Analysis',
  'panel.simulatedData': 'Simulated data',
  'panel.ruleVersion': 'Rule version',
  'panel.observedAt': 'Observed at',
  'panel.snapshotAt': 'Catalog snapshot',
  'panel.observationRange': 'Observation range',
  'panel.queryRange': 'Query interval (start excluded, end included)',
  'panel.forecastIssuedAt': 'Forecast issued at',
  'panel.visibleMetrics': 'Metrics',
  'panel.riskSummary': 'Risk summary',
  'panel.noRisk': 'No demonstration threshold was triggered in this period.',
  'panel.threshold': 'Threshold',
  'panel.maximum': 'Period maximum',
  'panel.minimum': 'Period minimum',
  'panel.triggeredAt': 'Triggered at',
  'panel.demoDisclaimer': 'Based on simulated data and demonstration rules; for system testing only.',
  'panel.dataReady': 'Scene data ready',
  'panel.stateUpdating': 'Updating dashboard…',
  'panel.stateUpdateFailed': 'Dashboard update failed. Please retry.',
  'panel.reportTitle': 'Weather service report draft',
  'panel.reportMock': 'Simulated data',
  'panel.reportReview': 'Human review required',
  'panel.reportIssuedAt': 'Issued',
  'panel.reportWindow': 'Forecast window',
  'panel.reportSources': 'Traceable sources',
  'panel.reportInvalid': 'The report result is incomplete and cannot be displayed.',
  'panel.stationLegend': 'Station status',
  'status.normal': 'Normal',
  'status.warning': 'Warning',
  'status.danger': 'Danger',
  'status.offline': 'Offline',
  'status.no_data': 'No data',
  'baseMap.label': 'Base map',
  'baseMap.satellite': 'Satellite',
  'baseMap.street': 'Street',
  'baseMap.dark': 'Dark',
  'baseMap.terrain': 'Terrain',
  'metric.temperature': 'Temperature',
  'metric.humidity': 'Humidity',
  'metric.windSpeed': 'Wind speed',
  'metric.precipitation': 'Precipitation',
  'metric.soilMoisture': 'Soil moisture',
  'table.station': 'Station',
  'table.type': 'Alert',
  'table.current': 'Current',
  'table.threshold': 'Threshold',
  'table.time': 'Time',
  'workbench.navTitle': 'Weather dashboard',
  'risk.pending': 'Not assessed',
  'grid.coordinates': '{longitude}°E, {latitude}°N',
  'workbench.mapDetails': 'Weather details and trends',
  'platform.title': 'Qingtongxia Seed Corn Smart Meteorological Service Platform',
  'workbench.pageTitle': 'Weather dashboard',
  'workbench.pageSubtitle': 'Observations, soil moisture, forecasts, and historical/climatology comparisons.',
  'workbench.modeObservations': 'Live monitoring',
  'workbench.modeForecast': 'Forecast',
  'workbench.modeComparison': 'History and normals',
  'climate.mock': 'Simulated data',
  'climate.presetAnchor': 'Presets use the archive end date’s month and year; custom dates stay unchanged.',
  'climate.exportFailed': 'Chart export failed. Try again.',
  'climate.availabilityLoading': 'Loading daily archive dates…',
  'climate.availabilityFailed': 'Daily archive dates are unavailable. Refresh to retry.',
  'climate.noArchive': 'This station has no archived complete daily records.',
  'climate.archiveRange': 'Daily archive: {start} – {end}',
  'climate.archiveDelayed': 'Daily records are delayed; latest complete date: {date}',
  'climate.coverage': '{name}: {valid}/{total} days ({percent}%)',
  'climate.definitionTitle': 'Indicator definitions and comparison basis',
  'climate.definitions': 'Active temperature sums daily means ≥10°C; hot days use daily maxima ≥35°C; cold days use daily minima <0°C. Rainfall is summed in mm. Reference day counts may be fractional multi-year averages.',
  'climate.precipitationDifference': 'Rainfall differences use percent when reference rainfall is positive, and mm when it is zero. Other indicators use absolute differences.',
  'climate.basisNote': 'Use the reference station and version approved for the project. These indicator counts are not crop disaster assessments.',
  'climate.missingAdvice': 'Adjust the interval or reference series, or complete the daily archive. Incomplete comparisons have no totals or exports.',
  'climate.exportContext': 'Query and statistical basis',
  'climate.exportedAt': 'Export time',
  'climate.detailExport': 'Daily or grouped contributions; cumulative chart selection does not change table values',
  'climate.trace': 'Request ID: {id}',
  'climate.real': 'Imported daily data',
  'climate.reference': 'Reference station and version',
  'climate.cross': 'Cross-station differences include local climate effects.',
  'climate.interpret': 'Explain these differences using the sources and comparison period.',
  'climate.interpretPlot': 'Explain these differences using the sources, comparison period, and current growth stage, including pros and cons for seed-corn growth.',
  'climate.plotContext': 'Plot: {plot} · Variety: {variety}',
  'climate.plotContextWithStage': 'Plot: {plot} · Variety: {variety} · Current growth stage: {stage}',
  'climate.loadFailed': 'Climate query failed. Check the weather service and retry.',
  'climate.missing': 'Incomplete data. Change the dates or deselect the missing reference to calculate differences.',
  'climate.noStation': 'No representative station found. Select a station on the map.',
  'climate.heat': 'Active temperature ≥10°C',
  'climate.rain': 'Precipitation',
  'climate.hot': 'Hot days ≥35°C',
  'climate.cold': 'Cold days <0°C',
  'climate.degree': '°C·d',
  'climate.days': 'days',
  'climate.recent': 'Last 10 days',
  'climate.month': 'This month',
  'climate.season': 'Growing season',
  'climate.year': 'Year to date',
  'climate.period': 'Period',
  'climate.average': 'Simulated mean',
  'climate.normal': 'Normal',
  'climate.other': 'Compare year',
  'climate.daily': 'Daily',
  'climate.total': 'Cumulative',
  'climate.ten': 'Ten-day periods',
  'climate.monthly': 'Monthly',
  'climate.diff': 'Difference',
  'climate.bad': 'Select a valid range of up to 366 days ending no later than today.',
  'climate.skip': 'Comparisons exclude February 29',
  'climate.note': 'The map shows observations. Daily values and reference means below are simulated.',
  'climate.ai': 'Ask AI',
  'climate.prompt': 'Explain only these simulated differences. Exclude them from formal reports and farming decisions.',
  'climate.failed': 'Could not send the request. Try again.',
  'climate.detail': 'Comparison details',
  'climate.viewChart': 'Trend chart',
  'climate.viewTable': 'Comparison table',
  'workbench.modeKnowledge': 'Knowledge base',
  'knowledge.navTitle': 'Knowledge base',
  'knowledge.pageTitle': 'Seed production knowledge library',
  'knowledge.pageSubtitle': 'Organize seed-corn procedures, advice, and cases in seven categories, tagged by growth stage, region, and season validity.',
  'knowledge.unavailable': 'Knowledge management requires the PostgreSQL backend service',
  'knowledge.upload': 'Upload file',
  'knowledge.purgeExpired': 'Clean expired files',
  'knowledge.purging': 'Cleaning…',
  'knowledge.purgeResult': 'Cleaned {docs} expired documents ({vectors} index entries removed)',
  'knowledge.refresh': 'Refresh',
  'knowledge.kpiTotal': 'Total files',
  'knowledge.kpiSearchable': 'Enabled',
  'knowledge.kpiPendingReview': 'Pending review',
  'knowledge.kpiProcessing': 'Organizing',
  'knowledge.kpiDisabledExpired': 'Removed / expired',
  'knowledge.kpiActiveVectors': 'Indexed items',
  'knowledge.searchPlaceholder': 'Search title, file name, or source',
  'knowledge.filterCategoryAll': 'All categories',
  'knowledge.filterReviewAll': 'All review states',
  'knowledge.filterLifecycleAll': 'All states',
  'knowledge.filterExpiredOnly': 'Expired only',
  'knowledge.catMaterial': 'Guides & standards',
  'knowledge.catRule': 'Hazard rules',
  'knowledge.catGrowthAdvice': 'Growth stage advice',
  'knowledge.catCase': 'Historical cases',
  'knowledge.catExpertExp': 'Expert experience',
  'knowledge.catTemplate': 'Service templates',
  'knowledge.catIndicator': 'Indicator results',
  'knowledge.statusSearchable': 'Enabled',
  'knowledge.statusPendingReview': 'Pending review',
  'knowledge.statusApproved': 'Approved',
  'knowledge.statusRejected': 'Returned',
  'knowledge.statusDisabled': 'Removed',
  'knowledge.statusDeleted': 'Removed',
  'knowledge.statusExpired': 'Expired',
  'knowledge.statusQueued': 'Waiting',
  'knowledge.statusParsing': 'Reading file',
  'knowledge.statusChunking': 'Splitting sections',
  'knowledge.statusEmbedding': 'Building search index',
  'knowledge.statusCompleted': 'Ready',
  'knowledge.statusFailed': 'Failed',
  'knowledge.emptyDocs': 'No documents yet. Click "Upload file" to import Word, PDF, Markdown, or text files.',
  'knowledge.selectDocHint': 'Select a document on the left to review its details, inspect split content, or enable it.',
  'knowledge.tabOverview': 'Details',
  'knowledge.tabChunks': 'Split content',
  'knowledge.tabRetrieve': 'Test search',
  'knowledge.chunksCount': 'Sections',
  'knowledge.vectorsCount': 'Indexed',
  'knowledge.pipelineTitle': 'File processing details',
  'knowledge.pipelineProgress': 'Progress',
  'knowledge.pipelineWarnings': 'Notices',
  'knowledge.pipelineReprocess': 'Re-organize file',
  'knowledge.pipelineReprocessing': 'Organizing…',
  'knowledge.chunkSizeLabel': 'Target section length',
  'knowledge.chunkOverlapLabel': 'Section overlap',
  'knowledge.reviewTitle': 'Review note',
  'knowledge.reviewCommentPlaceholder': 'Optional note or reason for returning this file',
  'knowledge.reviewApprove': 'Approve & enable',
  'knowledge.reviewReject': 'Return',
  'knowledge.reviewLogsTitle': 'Activity history',
  'knowledge.reviewLogsEmpty': 'No activity recorded yet.',
  'knowledge.actionDisable': 'Remove from search',
  'knowledge.actionSoftDelete': 'Remove',
  'knowledge.disableModalTitle': 'Remove this document from search?',
  'knowledge.disableModalDesc': 'Once removed, the assistant will immediately stop citing this document. Original records stay archived and can be re-enabled later.',
  'knowledge.disableReasonPlaceholder': 'Optional reason (e.g. outdated guide or replaced by a newer edition)',
  'knowledge.disableConfirm': 'Confirm removal',
  'knowledge.cancel': 'Cancel',
  'knowledge.metaTitle': 'Basic info & validity',
  'knowledge.metaSourceOrg': 'Source organization',
  'knowledge.metaValidFrom': 'Valid from',
  'knowledge.metaValidTo': 'Valid until',
  'knowledge.metaSave': 'Save changes',
  'knowledge.metaSaving': 'Saving…',
  'knowledge.metaSaved': 'Saved',
  'knowledge.uploadModalTitle': 'Upload document',
  'knowledge.uploadFileLabel': 'Choose file (.docx, .pdf, .md, .txt)',
  'knowledge.uploadFileHint': 'The system will read and split your file automatically. Review and enable it when ready.',
  'knowledge.uploadTitleLabel': 'Title',
  'knowledge.uploadCategoryLabel': 'Category',
  'knowledge.uploadSourceOrgLabel': 'Source organization',
  'knowledge.uploadGrowthLabel': 'Growth stages (comma-separated)',
  'knowledge.uploadHazardLabel': 'Hazard types (comma-separated)',
  'knowledge.uploadSubmit': 'Upload',
  'knowledge.uploadSubmitting': 'Uploading…',
  'knowledge.uploadFileRequired': 'Please choose a file first',
  'knowledge.uploadFileTooLarge': 'File exceeds the 30 MB upload limit',
  'knowledge.chunksLevelChild': 'By paragraph',
  'knowledge.chunksLevelParent': 'By chapter',
  'knowledge.chunksTypeTable': 'Table',
  'knowledge.chunksTypeText': 'Text',
  'knowledge.chunksTypeParent': 'Chapter',
  'knowledge.chunksVectorReady': 'Indexed',
  'knowledge.chunksVectorCleared': 'Not indexed',
  'knowledge.chunksEmpty': 'No split content yet.',
  'knowledge.chunksPageInfo': 'Page {page} / {totalPages} · {total} items',
  'knowledge.chunksPrev': 'Previous',
  'knowledge.chunksNext': 'Next',
  'knowledge.chunksPageLabel': 'Page',
  'knowledge.retrieveTitle': 'Test assistant search',
  'knowledge.retrievePlaceholder': 'Ask a question to check which enabled documents the assistant will find',
  'knowledge.retrieveAction': 'Search',
  'knowledge.retrieveRunning': 'Searching…',
  'knowledge.retrieveEmpty': 'No enabled documents matched this question.',
  'knowledge.retrieveSummary': 'Found {returned} matching passages in {ms} ms',
  'knowledge.retrieveShowParent': 'View full chapter',
  'knowledge.retrieveHideParent': 'Hide full chapter',
  'knowledge.retrieveParentLabel': 'Full chapter',
  'knowledge.retrieveRelatedCondition': 'Linked condition context',
  'knowledge.retrieveRelatedTable': 'Linked reference table',
  'knowledge.importedNoReprocess': 'Imported literature extracts preserve verified parent-child links and must be updated through the literature import workflow rather than re-organized here.',
  'knowledge.loadFailed': 'Unable to load documents',
  'knowledge.actionFailed': 'Action failed',
  'knowledge.stageDuration': '{ms} ms',
  'knowledge.stageChunkStats': '{parents} chapters / {children} paragraphs',
  'knowledge.stageVectorStats': '{vectors} indexed',
  'knowledge.retrieveTopK': 'Top {k}',
  'knowledge.retrieveDenseScore': 'semantic {score}',
  'knowledge.retrieveSparseScore': 'keyword {score}',
  'knowledge.retrieveFinalScore': 'score {score}',
  'knowledge.filterQuickAll': 'All',
  'knowledge.filterQuickActive': 'Enabled',
  'knowledge.filterQuickPending': 'Pending review',
  'knowledge.filterQuickInactive': 'Removed / expired',
  'knowledge.docParagraphSummary': '{category} · {count} paragraphs',
  'knowledge.uploadAdvancedToggle': 'Advanced options (tags & split settings)',
  'knowledge.pipelineToggleShow': 'Show processing details & advanced settings',
  'knowledge.pipelineToggleHide': 'Hide processing details',
  'knowledge.retrieveMatchPct': 'Match {pct}%',
  'knowledge.actionApproveLog': 'Approved & enabled',
  'knowledge.actionRejectLog': 'Returned',
  'knowledge.actionDisableLog': 'Removed from search',
  'knowledge.actionRestoreLog': 'Re-organized',
  'knowledge.actionPurgeLog': 'Expired cleanup',
  'knowledge.filterQuickDisabled': 'Removed',
  'knowledge.filterQuickExpired': 'Expired',
  'knowledge.tabIndexes': 'Index versions',
  'knowledge.actionRestore': 'Restore & re-organize',
  'knowledge.authoritativeBadge': 'Authoritative',
  'knowledge.validUntil': 'Valid until',
  'knowledge.validityWindow': 'Valid season',
  'knowledge.validityPermanent': 'No expiry',
  'knowledge.duplicateNotice': 'Duplicate file detected (matches {id})',
  'knowledge.disabledInfo': 'Removed reason: {reason}',
  'knowledge.metaAuthorityNote': 'Authority note',
  'knowledge.metaAuthoritative': 'Mark as authoritative source',
  'knowledge.metaAreaScope': 'Applicable areas (comma-separated)',
  'knowledge.metaGrowthScope': 'Applicable growth stages (comma-separated)',
  'knowledge.metaHazardType': 'Applicable hazards (comma-separated)',
  'knowledge.metaFileSize': 'File size',
  'knowledge.metaCreatedBy': 'Uploaded by',
  'knowledge.metaIndexVersion': 'Index version',
  'knowledge.jobHistoryTitle': 'Processing history',
  'knowledge.retrieveFilterStages': 'Growth stages (comma-separated)',
  'knowledge.retrieveFilterHazards': 'Hazards (comma-separated)',
  'knowledge.retrieveFilterRegions': 'Regions (comma-separated)',
  'knowledge.retrieveFilterIndexVersion': 'Target index version (optional)',
  'knowledge.indexTitle': 'Search index versions',
  'knowledge.indexActiveLabel': 'Active version',
  'knowledge.indexLoading': 'Loading index versions…',
  'knowledge.indexEmpty': 'No index releases recorded yet.',
  'knowledge.indexRebuild': 'Rebuild new version',
  'knowledge.indexRebuilding': 'Rebuilding…',
  'knowledge.indexTargetVersion': 'Target version (e.g. v2)',
  'knowledge.indexNotes': 'Release notes (optional)',
  'knowledge.indexVersionRequired': 'Enter a target version identifier',
  'knowledge.indexRebuildOk': 'Index version {version} built as canary',
  'knowledge.indexActivate': 'Activate',
  'knowledge.indexActivating': 'Switching…',
  'knowledge.indexActivateOk': 'Active index switched to {version}',
  'knowledge.indexRollback': 'Roll back active version',
  'knowledge.indexRollbackOk': 'Rolled back active index to {version}',
  'knowledge.indexCanaryOpen': 'Canary evaluate',
  'knowledge.indexCanaryRun': 'Run evaluation',
  'knowledge.indexCanaryRunning': 'Evaluating…',
  'knowledge.indexCanaryQueries': 'Evaluation queries (one per line)',
  'knowledge.indexCanaryRequired': 'Enter at least one evaluation query',
  'knowledge.indexCanarySummary': 'Baseline {baseline} · Hit rate {hitRate} · Avg {ms} ms',
  'knowledge.indexStatusActive': 'Active',
  'knowledge.indexStatusCanary': 'Canary',
  'knowledge.indexStatusBuilding': 'Building',
  'knowledge.indexStatusArchived': 'Archived',
  'knowledge.indexStatusRolledBack': 'Rolled back',
  'knowledge.indexStatusFailed': 'Failed',
  'knowledge.indexStats': '{vectors} vectors · {docs} docs',
  'knowledge.indexParent': 'Parent: {version}',
  'knowledge.indexQuota': 'Worker quota: {details}',
  'workbench.showingPrevious': 'Showing the last successful result',
  'workbench.warningsLoading': 'Loading weather warnings…',
  'workbench.warningsFailed': 'Weather warnings could not be updated',
  'workbench.warningsUpdatedAt': 'Last received: {time}',
  'workbench.refresh': 'Refresh',
  'workbench.exportCsv': 'Export CSV',
  'workbench.retry': 'Retry',
  'workbench.loading': 'Loading agricultural service data…',
  'workbench.loadFailed': 'Unable to load station and plot catalog from the agricultural service',
  'workbench.queryFailed': 'Unable to fetch the requested weather data',
  'workbench.kpiOnline': 'Online stations',
  'workbench.kpiOffline': 'Offline / no data',
  'workbench.kpiAlerts': 'Alert stations',
  'workbench.kpiPlots': 'Seed-corn plots',
  'workbench.kpiSnapshot': 'Latest snapshot',
  'workbench.searchStations': 'Search stations by name or ID',
  'workbench.searchPlots': 'Search plots, towns, or enterprises',
  'workbench.filterAll': 'All',
  'workbench.filterOnline': 'Online',
  'workbench.filterAlert': 'Alerts',
  'workbench.filterOffline': 'Offline',
  'workbench.emptyStations': 'No stations match the current filter.',
  'workbench.emptyPlots': 'No plots match the current filter.',
  'workbench.windowLabel': 'Window',
  'workbench.window24h': '24h',
  'workbench.window48h': '48h',
  'workbench.window72h': '72h',
  'workbench.window7d': '7 days',
  'workbench.forecast24h': '24h',
  'workbench.forecast7d': '7 days',
  'workbench.forecast10d': '10 days',
  'workbench.layoutOverlay': 'Overlay',
  'workbench.layoutSplit': 'Split',
  'workbench.compareHint': 'Select at least 2 online stations on the left to compare on one shared time axis.',
  'workbench.compareSelected': 'Selected',
  'workbench.statsMax': 'Period maximum',
  'workbench.statsMin': 'Period minimum',
  'workbench.statsRainSum': 'Cumulative precipitation',
  'workbench.statsCompleteness': 'Valid samples',
  'workbench.statsComplete': 'Complete',
  'workbench.statsIncomplete': 'Incomplete',
  'workbench.growthStage': 'Growth stage',
  'workbench.forecastRun': 'Forecast run',
  'workbench.validRange': 'Valid window',
  'workbench.riskAuto': 'Auto by growth stage',
  'workbench.riskHeat': 'Heat stress',
  'workbench.riskCold': 'Low temperature',
  'workbench.riskWindRain': 'Wind & rain lodging',
  'workbench.riskPlannedRain': 'Continuous rain',
  'workbench.riskPlannedHeavyRain': 'Heavy rain',
  'workbench.riskPlannedDrought': 'Drought',
  'workbench.riskPlannedTag': 'Rule pending',
  'workbench.riskLevelHigh': 'High risk',
  'workbench.riskLevelModerate': 'Moderate risk',
  'workbench.riskLevelLow': 'Low risk',
  'workbench.riskRunAction': 'Re-run assessment',
  'workbench.riskAssessing': 'Assessing…',
  'workbench.riskRuleIds': 'Rule ID',
  'workbench.riskAuthority': 'Authority',
  'workbench.riskDuration': 'Duration',
  'workbench.riskWindow': 'Triggered window',
  'workbench.matchedValue': 'Matched value',
  'workbench.windowMetrics': 'Window metrics',
  'workbench.riskHoursUnit': 'h',
  'workbench.riskEvidence': 'Traceable evidence',
  'workbench.riskChartTitle': 'Same-source forecast & rule threshold',
  'workbench.riskTraceId': 'Trace ID',
  'workbench.riskThresholdHeading': 'Rule threshold',
  'workbench.handoffReport': 'Draft report in chat',
  'workbench.handoffPrompt': 'Generate an agricultural weather service report draft for plot {plot} using forecast_run_id={run}, growth_record_id={stage}, hours={hours}, trace_id={trace}. Keep deterministic risk facts and review markers unchanged.',
  'workbench.realData': 'Operational data',
  'workbench.datasetVersion': 'Dataset',
  'workbench.noReadings': 'No valid readings in this interval.',
  'workbench.csvTime': 'Time',
  'workbench.csvStation': 'Station',
  'workbench.csvQuality': 'Quality',
  'workbench.csvStatus': 'Status',
  'workbench.csvLeadHours': 'LeadHours',
  'workbench.warningsTitle': 'Official weather warnings',
  'workbench.warningsShort': 'Weather warnings',
  'workbench.warningPanelCount': '{count} active',
  'workbench.warningOfficial': 'Official signal',
  'workbench.warningDemo': 'Demo sample',
  'workbench.warningAnalyze': 'AI assessment',
  'workbench.warningAnalyzing': 'Sending...',
  'workbench.warningAnalyzeFailed': 'Failed to send to assistant.',
  'workbench.warningAnalyzePrompt': 'Assess the agricultural impact and field-management advice for QingTongxia seed corn under this weather warning:\n{details}',
  'workbench.warningExpand': 'Show more',
  'workbench.warningCollapse': 'Show less',
  'workbench.warningSeverityRed': 'Red',
  'workbench.warningSeverityOrange': 'Orange',
  'workbench.warningSeverityYellow': 'Yellow',
  'workbench.warningSeverityBlue': 'Blue',
  'workbench.panelToggle': 'Data panel',
  'workbench.monitorToggle': 'Today\'s live',
  'workbench.monitorTitle': 'Today\'s live',
  'workbench.monitorClose': 'Collapse Today\'s live panel',
  'workbench.monitorResize': 'Resize Today\'s live panel',
  'workbench.monitorWarningsHeading': 'Official warnings',
  'workbench.monitorNoWarnings': 'No active official weather warnings',
  'workbench.monitorShowAllWarnings': 'Show all {count}',
  'workbench.monitorCollapseWarnings': 'Show top {count}',
  'workbench.monitorStationsHeading': 'Live stations',
  'workbench.monitorStationCount': '{online}/{total} online',
  'workbench.monitorColStation': 'Station',
  'workbench.monitorColTemp': 'Temp °C',
  'workbench.monitorColHumidity': 'RH %',
  'workbench.monitorColWind': 'Wind m/s',
  'workbench.monitorColPrecip': 'Rain mm',
  'workbench.monitorOpenChart': 'Open station chart',
  'workbench.hazardRoadIcing': 'Road icing',
  'workbench.hazardHeat': 'High temperature',
  'workbench.hazardGale': 'Gale',
  'workbench.hazardColdWave': 'Cold wave',
  'workbench.hazardFrost': 'Frost',
  'workbench.hazardRainstorm': 'Heavy rain',
  'workbench.hazardThunderstorm': 'Thunderstorm',
  'workbench.hazardHail': 'Hail',
  'workbench.hazardFog': 'Dense fog',
  'workbench.hazardHaze': 'Haze',
  'workbench.hazardSandstorm': 'Sandstorm',
  'workbench.hazardBlizzard': 'Blizzard',
  'workbench.hazardDrought': 'Drought',
  'workbench.hazardLowTemp': 'Low temperature',
  'workbench.closeWarnings': 'Close warnings',
  'workbench.forecastSourceLabel': 'Source',
  'workbench.forecastSourceGrid': 'Local grid forecast',
  'workbench.forecastSourceMock': 'Scenario forecast',
  'workbench.forecastStep': 'Step',
  'workbench.productRuns': 'Element runs',
  'workbench.precipitationProduct': 'Precipitation accumulation',
  'workbench.missingProducts': 'Missing runs',
  'workbench.windowCustom': 'Custom',
  'workbench.customStart': 'Start',
  'workbench.customEnd': 'End',
  'workbench.applyCustomRange': 'Apply',
  'workbench.freshnessDelayed': 'Data delayed',
  'workbench.freshnessExpired': 'Data expired',
  'workbench.stationRelationPending': 'Station unconfirmed',
  'workbench.stationRelationConfirmed': 'Station confirmed',
  'workbench.stationRelationConfirmAction': 'Confirm station',
  'workbench.unassignedTown': 'Unassigned town',
  'workbench.forecastThresholdNote': 'Dashed lines are reference thresholds from enabled rules applicable to the current growth stage, not triggered alerts',
  'situation.warnings': 'Active warnings',
  'situation.highRiskBases': 'High-risk bases',
  'situation.pendingReview': 'Pending review',
  'situation.liveStations': 'Live stations',
  'layer.controls': 'Map layers',
  'layer.stations': 'Auto stations',
  'layer.parcels': 'Seed bases',
  'layer.grid': 'Forecast grid',
  'layer.observationGrid': 'Hourly observation grid',
  'grid.observationUnavailable': 'No observation grid at this time, or loading failed',
  'grid.forecastUnavailable': 'No forecast available after the current time',
  'layer.gridTem': 'Temperature',
  'layer.gridTemMax': 'Max temp (12h)',
  'layer.gridTemMin': 'Min temp (12h)',
  'layer.gridPre': 'Precip (3h)',
  'layer.gridPre12': 'Precip (12h)',
  'layer.gridWin': 'Wind speed',
  'layer.gridRhu': 'Humidity',
  'layer.gridVis': 'Visibility',
  'layer.gridValues': 'Grid values',
  'layer.windField': 'Wind flow',
  'layer.clipNingxia': 'Ningxia',
  'layer.clipWuzhong': 'Wuzhong',
  'layer.wuzhongBoundary': 'Wuzhong boundary',
  'layer.ningxiaBoundary': 'Ningxia boundary',
  'layer.risk': 'Disaster risk',
  'layer.riskHigh': 'High',
  'layer.riskModerate': 'Moderate',
  'layer.riskLow': 'Low / None',
  'layer.riskPending': 'Pending data',
  'layer.warnings': 'Official warnings',
  'warnings.title': 'Official warnings',
  'warnings.empty': 'No active official warnings.',
  'warnings.official': 'Official',
  'warnings.demo': 'Simulated',
  'grid.obsHint': 'Forecast grid is shown on forecast slots',
  'grid.resetFilter': 'All',
  'timeline.label': 'Unified weather timeline',
  'timeline.previous': 'Previous time',
  'timeline.next': 'Next time',
  'timeline.play': 'Play',
  'timeline.pause': 'Pause',
  'timeline.observation': 'Obs',
  'timeline.forecast': 'Fcst',
  'timeline.empty': 'No timeline slots',
  'card.riskTitle': 'Agrometeorological risk assessment',
  'card.mapTitle': 'Thematic map artifact',
  'card.loadingImage': 'Loading authenticated PNG…',
  'card.imageError': 'Failed to load thematic map preview',
  'card.downloadPng': 'Download PNG',
  'card.switchEnterprise': 'Enterprise brief style',
  'card.switchOfficial': 'Official report style',
  'card.draftWithMap': 'Draft report with map',
  'card.draftWithMapPrompt': 'Generate an agricultural weather report draft from thematic map {artifactId}. Pass this exact ID in map_artifact_ids to generate_service_product_draft and preserve the map\'s evidence and coverage.',
  'card.conflictBadge': 'Multi-rule conflict',
  'card.missingDataBadge': 'Pending missing data',
  'card.viewAnchor': 'Verify source anchor',
  'card.anchorTitle': 'Verified knowledge source',
  'card.anchorVerified': 'Secondary auth verified',
  'card.anchorLoading': 'Verifying source access…',
  'card.anchorFailed': 'Unable to verify source anchor',
  'card.escalateManual': 'Escalate to expert',
  'card.escalatedReceipt': 'Ticket issued',
  'card.feedbackHelpful': 'Helpful',
  'card.feedbackInaccurate': 'Flag issue',
  'card.feedbackDone': 'Feedback saved',
  'products.navTitle': 'Service product management',
  'products.pageTitle': 'Service product management',
  'products.pageSubtitle': 'Stage analysis, material generation, review and publishing, archives, and service statistics.',
  'products.filterStatus': 'Filter status',
  'products.versionNumber': 'Version {number}',
  'products.statusAll': 'All statuses',
  'products.statusDraft': 'Draft',
  'products.statusPending': 'Pending review',
  'products.statusReturned': 'Returned',
  'products.statusApproved': 'Approved',
  'products.statusPublished': 'Published',
  'products.statusVoided': 'Voided',
  'products.empty': 'No service products yet.',
  'products.selectHint': 'Select a service product to inspect.',
  'products.colFacts': 'Assessment evidence and maps',
  'products.colKnowledge': 'Knowledge sources',
  'products.colContent': 'Product text',
  'products.noCitations': 'No knowledge citations attached.',
  'products.diffTitle': 'AI original vs manual edit diff',
  'products.commentPlaceholder': 'Review / return / void comment…',
  'products.saveDraft': 'Save draft',
  'products.submitReview': 'Submit for review',
  'products.returnDraft': 'Return',
  'products.approve': 'Approve & freeze',
  'products.publish': 'Publish',
  'products.void': 'Void',
  'products.exportDocx': 'Download Word',
  'products.exportPdf': 'Download PDF',
  'products.loadFailed': 'Failed to load service products',
  'products.actionFailed': 'Product workflow action failed',
  'delivery.openProduct': 'Open in review workbench',
  'card.draftWithRisk': 'Draft report from assessment',
  'card.draftWithRiskPrompt': 'Generate an agricultural weather report draft using the saved assessment {assessmentId}. Pass this exact assessment_id to generate_service_product_draft. Preserve the recorded findings and evidence.',
  'card.draftFailed': 'Could not send the draft request. Try again.',
  'products.loading': 'Loading service products…',
  'products.loadingDetail': 'Loading product details…',
  'products.detailFailed': 'Could not load this product. Try refreshing.',
  'products.mapFailed': 'Could not load the attached map',
  'products.mapCaption': 'Thematic map {id}',
  'products.unknown': 'Unknown',
  'products.noFacts': 'No assessment facts have been saved with this version.',
  'products.factUnavailable': 'This version references assessment {id}. Its details were not saved with the draft.',
  'products.factOutcome': 'Assessment {id} found {outcome}.',
  'products.factPlot': 'Assessed plot {plot}.',
  'products.factMaxTemp': 'Recorded maximum temperature: {value} °C.',
  'products.factWindow': 'The assessment covers {start} through {end}.',
  'products.factStage': 'Growth stage: {stage}.',
  'products.factRun': 'Evidence includes forecast run {run}.',
  'products.factMissing': 'Missing data: {fields}.',
  'products.factConflict': 'The rules produced conflicting results. Review is required.',
  'products.factDemo': 'This assessment uses unverified demonstration thresholds.',
  'products.factUnassessed': 'No completed assessments for plots {plots}.',
  'products.riskCritical': 'Critical risk',
  'products.riskNone': 'No apparent risk',
  'products.riskConfirmed': 'A reviewer confirmed the calculation.',
  'products.riskOverridden': 'A reviewer changed the conclusion to {level}.',
  'products.riskRejected': 'A reviewer rejected this calculation.',
  'products.saveBeforeReview': 'Save your edits before submitting.',
  'products.beforeEdit': 'Original',
  'products.afterEdit': 'Edited',
  'gov.tabKnowledge': 'Knowledge',
  'gov.tabArchive': 'Seed-corn archive & Excel',
  'gov.tabRules': 'Hazard rules & replay (6)',
  'gov.tabTemplates': 'Service templates (5)',
  'gov.excelTemplate': 'Download Excel template',
  'gov.excelExport': 'Export archive Excel',
  'gov.excelImport': 'Batch import Excel',
  'gov.importOk': 'Batch import succeeded (plots/stages)',
  'gov.importBlocked': 'Batch import blocked by validation errors',
  'gov.loadFailed': 'Failed to load governance data',
  'gov.colPlot': 'Plot',
  'gov.colVariety': 'Variety',
  'gov.colParents': 'Parent lines / ratio',
  'gov.colSowing': 'Sowing date',
  'gov.colStage': 'Current growth stage',
  'gov.ruleEnable': 'Enable rule',
  'gov.ruleDisable': 'Disable rule',
  'gov.ruleReplay': 'Replay',
  'gov.replayResult': 'Replay result',
  'gov.tplRequired': 'Required variables',
  'gov.paramDemonstration': 'Demonstration thresholds · not business-verified',
  'gov.paramVerified': 'Thresholds verified',
  'gov.applicableStages': 'Applicable stages',
  'gov.viewThresholds': 'View threshold DSL',
  'gov.replaySource': 'Replay source (real history)',
  'gov.loadSequence': 'Load real sequence',
  'gov.sequenceRows': 'Rows',
  'gov.sequenceRange': 'Range',
  'gov.editSequence': 'Edit sequence (JSON)',
  'gov.replayNeedsSequence': 'Load a real sequence first',
  'gov.sequenceInvalid': 'Sequence JSON is invalid',
  'gov.replayStatusTriggered': 'Triggered',
  'gov.replayStatusNotTriggered': 'Not triggered',
  'gov.replayStatusInsufficient': 'Insufficient data',
  'gov.actionFailed': 'Action failed',
  'gov.stationLabel': 'Station',
  'gov.ruleVersion': 'Version',
  'gov.editRule': 'Edit thresholds',
  'gov.editConditions': 'Threshold DSL (JSON)',
  'gov.paramStatus': 'Parameter status',
  'gov.riskLevel': 'Risk level',
  'gov.compareReplay': 'Compare replay',
  'gov.saveRule': 'Save',
  'gov.cancelEdit': 'Cancel',
  'gov.beforeEdit': 'Before',
  'gov.afterEdit': 'After',
  'gov.conditionsInvalid': 'Threshold DSL must be a JSON object',
  'gov.saveFailed': 'Save failed',
  'gov.paramDemoOption': 'Demonstration thresholds',
  'gov.paramVerifiedOption': 'Verified thresholds',
  'gov.ruleFilterHazardAll': 'All hazards',
  'gov.ruleFilterStatusAll': 'All statuses',
  'gov.ruleFilterEnabled': 'Enabled',
  'gov.ruleFilterDisabled': 'Disabled',
  'gov.ruleEmpty': 'No rules match the current filters',
  'gov.hazardHeatStress': 'Heat stress',
  'gov.hazardContinuousRain': 'Continuous rain',
  'gov.hazardHighWind': 'High wind',
  'gov.hazardHeavyRain': 'Heavy rain',
  'gov.hazardDrought': 'Drought',
  'gov.hazardEarlyFrost': 'Early frost',
  'gov.hazardLowTemperature': 'Low temperature',
  'gov.hazardWindRainLodging': 'Wind and rain lodging',
  'gov.ruleLifecycleActive': 'Active',
  'gov.ruleLifecyclePending': 'Pending review',
  'gov.ruleLifecycleDisabled': 'Disabled',
  'gov.ruleLifecycleDeprecated': 'Deprecated mock',
  'gov.ruleSupersedes': 'Supersedes {id}',
  'gov.ruleActivatedMeta': 'Activated by {actor} at {time}',
  'gov.ruleChangeReason': 'Reason: {reason}',
  'gov.ruleSourceRef': 'Reference document',
  'gov.ruleAssumptions': 'Unverified assumptions',
  'gov.ruleAdvisory': 'Advisory conditions',
  'gov.ruleNewVersionLabel': 'New version (optional, auto-increments)',
  'gov.ruleChangeReasonLabel': 'Change reason (optional)',
  'gov.ruleVersionEditHint': 'Saving creates a pending new version; the current active version remains in effect until approved.',
  'gov.ruleSaveAsNewVersion': 'Save as pending version',
  'gov.ruleVersionCreated': 'Created pending version {id} (previous version remains active)',
  'gov.ruleActivate': 'Approve and activate',
  'gov.ruleActivateTitle': 'Approve and activate rule version',
  'gov.ruleActivateHint': 'Activating {id} atomically disables any currently enabled version of the same rule and records an audit log entry.',
  'gov.ruleActivateReasonLabel': 'Approval and change reason',
  'gov.ruleActivateReasonPlaceholder': 'Enter review conclusion or calibration basis',
  'gov.ruleActivateReasonRequired': 'Please enter an approval reason.',
  'gov.ruleActivateConfirm': 'Confirm activation',
  'gov.ruleActivatedNotice': 'Activated {id} (audit {auditId})',
  'gov.ruleCreatedPendingHint': 'New rules are created as pending and disabled until approved.',
  'gov.ruleAdd': 'New rule',
  'gov.ruleCreateTitle': 'New risk rule',
  'gov.ruleCreated': 'Created rule {id}',
  'gov.ruleSaved': 'Saved rule {id}',
  'gov.ruleNameRequired': 'Rule name is required',
  'gov.ruleNameLabel': 'Rule name',
  'gov.ruleIdOptional': 'Rule ID (optional)',
  'gov.ruleHazardLabel': 'Hazard',
  'gov.rulePriority': 'Priority {priority}',
  'gov.rulePriorityLabel': 'Priority',
  'gov.ruleRecommendations': 'Recommendations: {codes}',
  'gov.ruleRecommendationsLabel': 'Recommendation codes (comma-separated)',
  'gov.ruleReviewStatus': 'Review: {status}',
  'gov.ruleThresholdSource': 'Source: {source}',
  'gov.dslModeType': 'Clause type',
  'gov.dslTypeConsecutiveHours': 'Consecutive hours',
  'gov.dslTypeWindowMax': 'Window maximum',
  'gov.dslTypeWindowMin': 'Window minimum',
  'gov.dslTypeWindowSum': 'Window sum',
  'gov.dslTypeWindowMean': 'Window mean',
  'gov.dslTypeConsecutiveDays': 'Consecutive days',
  'gov.dslFieldLabel': 'Observation field',
  'gov.dslOperatorLabel': 'Operator',
  'gov.dslValueLabel': 'Threshold value',
  'gov.dslMinHoursLabel': 'Min hours',
  'gov.dslMaxGapHoursLabel': 'Max gap hours',
  'gov.dslWindowHoursLabel': 'Window hours (optional)',
  'gov.dslAggLabel': 'Daily aggregation',
  'gov.dslAggSum': 'Sum',
  'gov.dslAggMax': 'Maximum',
  'gov.dslAggMin': 'Minimum',
  'gov.dslAggMean': 'Mean',
  'gov.dslMinDaysLabel': 'Min days',
  'gov.dslMinHoursPerDayLabel': 'Min hours per day',
  'gov.dslCompositeHint': 'Composite or multi-clause DSL rule; edit the JSON below directly',
  'gov.dslTypeSameHourAll': 'All conditions in the same hour',
  'gov.dslTypeAllOf': 'All conditions',
  'gov.dslTypeAnyOf': 'Any condition',
  'gov.dslAddCondition': 'Add condition',
  'gov.dslRemoveCondition': 'Remove condition',
  'gov.dslAdvancedJson': 'Advanced: raw condition JSON',
  'workbench.meanHumidity': 'Average relative humidity',
  'gov.dslMinCoverageHoursLabel': 'Minimum daily coverage hours (optional)',
  'workbench.missingElements': 'Missing elements',
  'workbench.peakWind': 'Maximum wind speed',
  'workbench.peakRain': 'Maximum hourly rainfall',
  'workbench.totalRain': 'Total precipitation',
  'workbench.meanMoisture': 'Average soil moisture',
  'workbench.lowTemperature': 'Minimum temperature',
  'workbench.highTemperature': 'Maximum temperature',
  'workbench.stageMissing': 'Growth stage unavailable',
  'workbench.riskPendingData': 'Awaiting data',
  'workbench.noRiskTriggered': 'No risk rule triggered',
  'workbench.actionHeat': 'Check field cooling and irrigation measures before drafting advice',
  'workbench.actionRain': 'Check field drainage and moisture protection before drafting advice',
  'workbench.actionWind': 'Check field support and lodging prevention before drafting advice',
  'workbench.actionDrought': 'Check soil moisture and irrigation options before drafting advice',
  'workbench.actionFrost': 'Check frost protection measures before drafting advice',
  'workbench.actionReview': 'Review field conditions and draft advice',
  'workbench.riskConflict': 'Multiple risk rules triggered; review them together',
  'workbench.riskBasis': 'Assessment evidence and sources',
  'workbench.assessmentId': 'Assessment ID',
  'workbench.sixRiskHandoffPrompt': 'Draft an agricultural weather service report for plot {plot} using saved assessment {assessment}, forecast_run_id={run}, growth_record_id={stage}, hours={hours}, trace_id={trace}. Preserve the saved risk findings and human-review markers.',
  'archive.pageTitle': 'Seed-corn archive',
  'archive.pageSubtitle': 'Review plots, growth stages and representative stations',
  'archive.navTitle': 'Seed-corn archive',
  'archive.onlyPending': 'Needs confirmation only',
  'archive.stationPending': 'Station needs confirmation',
  'archive.stationMissing': 'Representative station missing',
  'archive.stageMissing': 'Current growth stage missing',
  'archive.viewRisk': 'View risk assessment',
  'archive.searchStation': 'Search station by name or number',
  'archive.stationUnselected': 'Select a station',
  'archive.unknownStation': 'Previously selected station ({id})',
  'gov.replaySourceSummary': '{station} · {start}–{end} · {total} samples, {valid} valid, {missing} missing',
  'gov.sequenceLoading': 'Loading observations…',
  'gov.sequenceTime': 'Time',
  'gov.sequenceQuality': 'Quality',
  'gov.opAtLeast': ' at least',
  'gov.opAbove': ' above',
  'gov.opAtMost': ' at most',
  'gov.opBelow': ' below',
  'sourcePanel.title': 'Knowledge source',
  'sourcePanel.empty': 'Click a knowledge citation in chat to view its original passage.',
  'sourcePanel.openCitationTitle': 'View original knowledge passage ({id})',
  'sourcePanel.sourceOrg': 'Source organization',
  'sourcePanel.sectionPath': 'Section',
  'sourcePanel.chunkId': 'Chunk ID',
  'sourcePanel.authoritative': 'Authoritative',
  'sourcePanel.unverified': 'Demonstration',
  'sourcePanel.recent': 'Recent citations',
  'gov.opEqual': ' equals',
  'gov.joinAll': ' and ',
  'gov.joinAny': ' or ',
  'gov.summaryHours': ', for at least {hours} hours',
  'gov.summaryDays': ', for at least {days} days',
  'gov.summaryWindow': 'Over {hours} hours, ',
  'gov.fieldTemperatureC': 'Temperature (°C)',
  'gov.fieldTemperatureMaxC': 'Daily max temperature (°C)',
  'gov.fieldTemperatureMinC': 'Daily min temperature (°C)',
  'gov.fieldRelativeHumidityPct': 'Relative humidity (%)',
  'gov.fieldWindSpeedMs': 'Wind speed (m/s)',
  'gov.fieldPrecipitationMm': 'Precipitation (mm)',
  'gov.fieldSoilMoisturePct': 'Soil moisture (%)',
  'gov.fieldSunshineHours': 'Sunshine hours (h)',
  'gov.customRangeInvalid': 'Select valid start and end times with end after start',
  'gov.addPlot': 'Add plot',
  'gov.editPlot': 'Edit',
  'gov.manageStages': 'Growth stages',
  'gov.queryDateLabel': 'Query date',
  'gov.searchPlotsPlaceholder': 'Search plot, town, variety, enterprise, or station',
  'gov.archiveLoading': 'Loading seed-corn archive…',
  'gov.archiveEmpty': 'No matching seed-corn plots found.',
  'gov.colArea': 'Area (mu)',
  'gov.colStation': 'Station',
  'gov.colHarvest': 'Expected harvest',
  'gov.colActions': 'Actions',
  'gov.stageCountBadge': '{count} stages',
  'gov.plotSaved': 'Plot archive saved',
  'gov.plotModalCreateTitle': 'Add seed-corn plot',
  'gov.plotModalEditTitle': 'Edit seed-corn plot',
  'gov.plotIdLabel': 'Plot ID',
  'gov.plotNameLabel': 'Plot name',
  'gov.townLabel': 'Town',
  'gov.villageLabel': 'Village',
  'gov.areaMuLabel': 'Area (mu)',
  'gov.varietyLabel': 'Variety',
  'gov.enterpriseLabel': 'Seed enterprise',
  'gov.sowingDateLabel': 'Sowing date',
  'gov.harvestDateLabel': 'Expected harvest date',
  'gov.primaryStationLabel': 'Primary station ID',
  'gov.sowingRatioLabel': 'Row ratio',
  'gov.femaleParentLabel': 'Female parent',
  'gov.maleParentLabel': 'Male parent',
  'gov.plotIdRequired': 'Plot ID and plot name are required',
  'gov.plotAreaInvalid': 'Area must be a non-negative number',
  'gov.plotHarvestBeforeSowing': 'Expected harvest date cannot be earlier than sowing date',
  'gov.stagesPanelTitle': 'Growth stage schedule — {plot}',
  'gov.addStage': 'Add stage',
  'gov.editStage': 'Edit',
  'gov.stagesLoading': 'Loading growth stages…',
  'gov.stagesEmpty': 'No growth stages recorded for this plot.',
  'gov.stageCodeLabel': 'Stage code',
  'gov.stageNameLabel': 'Stage name',
  'gov.stageStartLabel': 'Start date',
  'gov.stageEndLabel': 'End date',
  'gov.stageSourceLabel': 'Source type',
  'gov.stageReasonLabel': 'Revision reason',
  'gov.stageSaved': 'Growth stage saved',
  'gov.stageRequiredError': 'Stage code, name, start date, and end date are required',
  'gov.stageDateOrderError': 'End date cannot be earlier than start date',
  'gov.stageCustomCode': 'Custom stage',
  'gov.stageSowing': 'Sowing',
  'gov.stageEmergence': 'Emergence',
  'gov.stageBooting': 'Big trumpet',
  'gov.stageSeedling': 'Seedling',
  'gov.stageJointing': 'Jointing',
  'gov.stageTasseling': 'Tasseling & silking',
  'gov.stagePollination': 'Pollination',
  'gov.stageFilling': 'Grain filling',
  'gov.stageMaturity': 'Maturity',
  'gov.sourceManualConfirmed': 'Manual confirmed',
  'gov.sourceFieldSurvey': 'Field survey',
  'gov.sourceEstimated': 'Estimated',
  'gov.revisionsTitle': 'Growth stage revision log',
  'gov.revisionsEmpty': 'No growth stage revisions recorded yet.',
  'gov.revActionCreate': 'Created',
  'gov.revActionUpdate': 'Updated',
  'growth.archive': 'Plot interval',
  'growth.inherit': 'This variety uses the shared calendar until you save its own rules.',
  'growth.incomplete': 'Missing data only',
  'growth.plotLevel': 'Plot level',
  'growth.remaining': 'Days left',
  'growth.export': 'Export statistics',
  'growth.chart': 'Export chart',
  'growth.missingCount': 'Plots missing data',
  'growth.sownArea': 'Sown area (mu)',
  'growth.scope': 'Selection',
  'growth.reportScope': 'Reports cover whole towns. Platform totals follow filters.',
  'growth.originAuto': 'Manual entry',
  'growth.season': 'Season',
  'growth.stageBasis': 'Stage source',
  'growth.askTown': 'Summarize towns',
  'growth.askTransition': 'Draft reminder',
  'growth.townPrompt': 'Summarize stage distribution for the supplied date and scope. Separate platform and town reports, simulation and missing data.',
  'growth.transitionPrompt': 'Draft reminders using these transition dates. Identify simulated and estimated data and avoid unsupported weather claims.',
  'growth.parent': 'Parent',
  'growth.overview': 'Growth overview',
  'growth.flower': 'Flowering',
  'growth.female': 'Female',
  'growth.male': 'Male',
  'growth.town': 'Town',
  'growth.towns': 'Town summary',
  'growth.all': 'City',
  'growth.enterprise': 'All enterprises',
  'growth.variety': 'All varieties',
  'growth.only': 'Transitions within five days',
  'growth.realData': 'Real data',
  'growth.monthDayFormat': 'MM-DD',
  'growth.sortMatch': 'Timing match first',
  'growth.matchOnly': 'Timing match does not establish pollination success. Weather hazards are assessed in Disaster monitoring.',
  'growth.statisticsSource': 'Weather source',
  'growth.statsPermission': 'No weather access; stage progress remains available',
  'growth.statsUnavailable': 'Daily records unavailable; refresh to retry',
  'growth.statsMismatch': 'Simulated weather is not used for real plots',
  'growth.openDisaster': 'View disaster assessment',
  'growth.disasterPending': 'Assessment page pending; only the selected growth context is shown',
  'growth.handoffContext': 'Plot {plot} · stage {stage} · {start} – {end}',
  'growth.reminderHint': 'Tasks appear five days before transition and remain through that day. Schedule corrections reopen review; no external messages are sent.',
  'growth.play': 'Play',
  'growth.pause': 'Pause',
  'growth.today': 'Today',
  'growth.demo': 'Demo season',
  'growth.mock': 'Simulated data',
  'growth.forecast': 'Calendar estimate',
  'growth.obs': 'Field observation',
  'growth.list': 'Plots',
  'growth.reminders': 'Transitions',
  'growth.next': 'Next stage',
  'growth.done': 'Handled',
  'growth.handle': 'Mark handled',
  'growth.undo': 'Reopen',
  'growth.missing': 'Missing observations',
  'growth.pending': 'Pending review',
  'growth.good': 'Flowering timing matches',
  'growth.risk': 'Flowering timing mismatch',
  'growth.unknown': 'Unknown stage',
  'growth.not_sown': 'Not sown',
  'growth.sowing_unconfirmed': 'Sowing unconfirmed',
  'growth.harvested': 'Harvested',
  'growth.fallow': 'Fallow',
  'growth.back': 'Back to list',
  'growth.summary': 'Overview',
  'growth.records': 'Records',
  'growth.risks': 'Related risks',
  'growth.weather': 'Open forecast',
  'growth.riskHelp': 'Check the plot forecast for weather risks separately from flowering overlap.',
  'growth.plot': 'Plot',
  'growth.mu': 'mu',
  'growth.count': 'Plots',
  'growth.area': 'Area (mu)',
  'growth.progress': 'Platform sown area',
  'growth.official': 'Reported progress',
  'growth.breakdown': 'Area by stage (mu)',
  'growth.report': 'Enter town report',
  'growth.planned': 'Planned area (mu)',
  'growth.sown': 'Sown area (mu)',
  'growth.origin': 'Source',
  'growth.note': 'Notes',
  'growth.reason': 'Reason (required)',
  'growth.confirmReason': 'Reason for decision',
  'growth.confirm': 'Confirm decision',
  'growth.seen': 'Stage',
  'growth.onset': 'Onset',
  'growth.percent': 'Proportion (%)',
  'growth.flower_start': 'Flowering start',
  'growth.flower_end': 'Flowering end',
  'growth.stage': 'Stage',
  'growth.mode': 'Observation type',
  'growth.save': 'Save',
  'growth.saved': 'Saved',
  'growth.refresh': 'Refresh',
  'growth.loading': 'Loading growth data…',
  'growth.empty': 'No records in this selection',
  'growth.history': 'Revision history',
  'growth.import': 'Import Excel',
  'growth.template': 'Download template',
  'growth.badFile': 'Choose an xlsx file under 6 MB',
  'growth.date': 'Production date',
  'growth.mapError': 'Map unavailable. Use the list below.',
  'growth.pollen': 'Pollen shed',
  'growth.silk': 'Silking',
  'growth.overlap': 'Overlap (inclusive days)',
  'growth.delta': 'Start difference (silk minus pollen, days)',
  'growth.advice': 'Rule suggestion',
  'growth.evidence': 'Solid lines indicate observations. Dashed lines indicate estimates. Verify both dates before confirming.',
  'growth.rules': 'Growth calendar',
  'growth.ruleHelp': 'Demo durations start at sowing. Pollen and silk offsets start at flowering. Leave the threshold blank to disable suggestions. Changes require new decisions.',
  'growth.male_delay': 'Male sowing offset (days)',
  'growth.pollenOffset': 'Pollen offset (days)',
  'growth.silkOffset': 'Silk offset (days)',
  'growth.window': 'Window duration (days)',
  'growth.minimum': 'Minimum overlap for a positive suggestion',
  'growth.quick': 'Explain flowering',
  'growth.prompt': 'Explain pollen, silk and overlap for the selected plot and date. Separate observations from estimates and flag missing evidence. Leave confirmation to the reviewer.',
  'growth.draft': 'Draft transition notice',
  'growth.draftPrompt': 'Check the next stages and estimated dates for both lines and draft a grower notice. Identify missing dates.',
  'growth.version': 'Version',
  'growth.adjust': 'Correct',
  'growth.confirmLabel': 'Decision',
  'growth.pendingData': 'Unavailable',
  'growth.readOnly': 'Read only',
  'growth.legend': 'Legend',
  'growth.nonseason': 'Off season',
  'growth.filters': 'Filters',
  'growth.clearFilters': 'Clear',
  'growth.dataActions': 'Data',
  'growth.kpiInField': 'In-field area',
  'growth.kpiDominant': 'Main stage',
  'growth.kpiImminent': 'Transitions within five days',
  'growth.kpiIncomplete': 'Needs data',
  'growth.daysUnit': 'd',
  'growth.daysLater': 'd left',
  'growth.plotsUnit': 'plots',
  'growth.sownLabel': 'Sown',
  'growth.overlapWindow': 'Overlap',
  'growth.overlapShort': 'Overlap',
  'growth.deltaShort': 'Start gap',
  'growth.silkMinusPollen': 'Silk − pollen',
  'growth.noIntervals': 'No stage timeline yet',
  'growth.status': 'Timing match',
  'growth.currentDay': 'View day',
  'growth.platformSown': 'Platform',
  'growth.officialSown': 'Reported',
  'growth.sowingCompare': 'Sowing progress',
  'growth.stageMix': 'Stage breakdown',
  'growth.editNotice': 'Correcting',
  'growth.newObservation': 'Record observation',
  'growth.cancel': 'Close',
  'growth.overlapShortUnit': 'Overlap',
  'growth.stageStats': 'Stage statistics',
  'growth.stageMatch': 'Weather on selected day',
  'growth.overlapWeather': 'Weather during overlap',
  'growth.wxActual': 'Observed',
  'growth.wxForecast': 'Forecast',
  'growth.wxrisk': 'Threshold reached',
  'growth.wxwatch': 'Approaching threshold',
  'growth.wxunknown': 'Needs review',
  'growth.wxclear': 'Below trigger',
  'growth.wxMissing': 'No stage weather available',
  'growth.wxBasis': 'Daily archive subtotals through the selected day. Active temperature sums daily means at least 10°C; hot days have maxima at least 35°C. Missing dates are excluded, not zero-filled. These are statistics, not disaster assessments or climate normals.',
  'growth.wxCoverage': 'Available / expected days',
  'growth.wxHeat': 'Active temperature ≥10°C (°C·d)',
  'growth.wxRain': 'Rain (mm)',
  'growth.wxHot': 'Days ≥35°C',
  'growth.wxDates': 'Period',
  'growth.wxStart': 'Observed onset',
  'growth.wxArchive': 'Archive or estimate',
  'growth.wxScope': 'Use the map filters to select a variety. Rows follow the selected parent and plots.',
  'growth.wxTown': 'Missing stage evidence',
  'growth.wxSow': 'Unsown plots',
  'growth.wxSowRisk': 'Hold and check',
  'growth.wxSowOk': 'Suitable on configured indicators',
  'growth.wxArea': 'Area at threshold',
  'growth.wxDraft': 'Transition draft',
  'growth.wxLimits': 'Thresholds for calculations (blank for display only)',
  'growth.limit_heat': 'High temperature > °C',
  'growth.limit_minimum': 'Minimum temperature ≤ °C',
  'growth.limit_mean': 'Mean temperature < °C',
  'growth.limit_cold': 'Mean for 3 consecutive days ≤ °C',
  'growth.limit_wind': 'Maximum wind ≥ m/s',
  'growth.limit_humidity': 'Minimum humidity < %',
  'growth.limit_wet': 'Relative soil moisture > %',
  'growth.limit_dry': 'Relative soil moisture < %',
  'growth.limit_rain': 'Daily rain ≥ mm',
  'growth.limit_five_day_rain': '5-day rain ≥ mm',
  'growth.departureEarly': 'Before reference period by',
  'growth.departureLate': 'After reference period by',
  'growth.departureNormal': 'Within reference period',
  'growth.offSeasonTitle': 'Off-season — no in-field plots on this date',
  'growth.offSeasonDesc': 'Seed corn grows from April to September. Pick a season date below or jump to the 2026 demo flowering peak.',
  'growth.jumpDemoSeason': 'Open 2026 demo flowering peak (07-01)',
  'growth.annualGuideLabel': 'Annual service guide',
  'growth.normalPeriod': 'Plan window',
  'growth.coreRisks': 'Core risks',
  'growth.serviceFocus': 'Focus',
  'growth.requiredMaterials': 'Products',
  'growth.targetUsers': 'Audience',
  'growth.stageDistTitle': 'Stage distribution in selection',
  'growth.kpiFlowerRisk': 'Flowering timing mismatch',
  'growth.currentStageBadge': 'Current',
  'growth.openFlowerDetail': 'Review flowering',
  'growth.flowerPlainMissing': 'Pollen or silk window is missing — record field dates before review.',
  'growth.flowerPlainZero': 'Pollen and silk dates do not overlap.',
  'growth.flowerPlainOverlap': 'Overlap',
  'growth.flowerGapDays': 'Separated',
  'growth.clusterDominant': 'Main',
  'growth.clusterRiskAlert': 'flowering risk',
  'growth.clusterShiftAlert': 'shifting soon',
  'growth.annualPlanTitle': 'Annual seed-corn service checklist',
  'growth.annualPlanSubtitle': 'Annual plan windows, hazard thresholds, service focus, and required products across all 8 stages.',
  'growth.leafStage': 'Phenology',
  'growth.thresholdSummary': 'Hazard thresholds',
  'growth.editPlan': 'Edit checklist',
  'growth.savePlan': 'Save checklist',
  'growth.seasonTrackLabel': 'Mother timeline',
  'growth.viewSpatial': 'Spatial monitor',
  'growth.viewGantt': 'Growth timeline',
  'growth.viewFlowering': 'Flowering analysis',
  'growth.viewTowns': 'Town dashboard',
  'growth.collapsePanel': 'Collapse panel',
  'growth.expandPanel': 'Open panel',
  'growth.resizePanel': 'Resize right inspector panel',
  'growth.searchPlots': 'Search plots or variety',
  'growth.aiAssist': 'AI assistant',
  'growth.aiPromptSpatial': 'Analyze the current seed-corn spatial growth situation and key agrometeorological service actions for the selected scope.',
  'growth.aiPromptGantt': 'Analyze current growth stage progress against the annual plan reference windows and highlight plots needing attention.',
  'growth.aiPromptFlowering': 'Summarize parent flowering timing, overlap and evidence; do not infer pollination success or weather hazards',
  'growth.aiPromptTowns': 'Summarize sowing progress, stage distribution and missing observations in the selected towns',
  'growth.sourceFieldObserved': 'Field observed',
  'growth.sourceManualVerified': 'Manually verified',
  'growth.sourceOnsetConfirmed': 'Start confirmed · end pending',
  'growth.sourceCalendarEstimated': 'Calendar estimate',
  'growth.sourcePlanReference': 'Annual plan reference',
  'growth.removeFilter': 'Remove filter',
  'growth.scopeBeforeFilters': 'Scope overview · before quick filters',
  'growth.weatherMissing': 'Weather data unavailable',
  'growth.flowerNoOverlap': 'No overlap period',
  'growth.flowerMissingWindow': 'Add both parents’ flowering dates to assess weather risk',
  'growth.flowerScopeHint': 'Summary covers all plots in scope; the list shows matching plots. Missing flowering dates and missing stage observations are counted separately.',
  'growth.ganttMonth': 'Current month',
  'growth.ganttRecent': 'Recent',
  'growth.ganttSeason': 'Production season',
  'growth.ganttAll': 'All dates',
  'growth.ganttRange': 'Timeline range',
  'growth.ganttSeasonHint': 'Production season: March 20–October 20. Choose all dates to inspect records outside this range.',
  'growth.ganttMonthHint': 'Showing the selected production month. Change the production date to inspect another month.',
  'growth.ganttFullHint': 'Showing all plot records and annual-plan reference dates.',
  'growth.sourceDailyArchive': 'Station daily archive',
  'growth.sourceHourlyObs': 'Station hourly observations',
  'growth.sourceStationForecast': 'Station forecast',
  'growth.sourcePlotForecast': 'Plot grid forecast',
  'growth.missingElements': 'Missing elements',
  'growth.analysisBaseline': 'Analysis baseline',
  'growth.updateBaseline': 'Use production date',
  'growth.weatherStation': 'Weather station',
  'growth.chooseStation': 'Select an associated station',
  'growth.weatherTracks': 'Weather and growth on the same date scale',
  'growth.heat10': 'Active accumulated temperature ≥10°C',
  'growth.dailyEvidence': 'Daily weather evidence',
  'growth.riskDays': 'Risk days',
  'growth.clearDays': 'Checked non-risk days',
  'growth.watchDays': 'Watch days (included in non-risk)',
  'growth.missingDays': 'Unknown days',
  'growth.riskLevel': 'Configured weather risk level',
  'growth.unconfiguredRisk': 'Risk grading not configured',
  'growth.exportPatrol': 'Export inspection list',
  'growth.pinScope': 'Keep this scope across views',
  'growth.brushScope': 'Selected plot scope',
  'growth.clearScope': 'Clear selected scope',
  'growth.brushSelect': 'Select plot for scope',
  'growth.sortFlowering': 'Sort flowering analysis',
  'growth.sortRisk': 'Risk days first',
  'growth.sortOverlap': 'Shortest overlap first',
  'growth.sortDifference': 'Largest timing difference first',
  'growth.sortMissing': 'Missing data first',
  'growth.sortTown': 'By town',
  'growth.dailyCountsHint': 'Flowering overlap describes timing, not pollination success. Weather hazards are assessed in Disaster monitoring.',
  'growth.archiveMissingHint': 'Daily archives do not contain historical wind, humidity or soil moisture. Missing data stays unknown.',
  'growth.analysisRetry': 'Retry analysis',
  'growth.analysisLoading': 'Loading daily evidence…',
  'growth.locator': 'Plot location',
  'growth.inspectDay': 'Inspect day',
  'growth.thresholds': 'Stage thresholds',
  'growth.forecastIssue': 'Forecast issue',
  'growth.analysisVersion': 'Evidence version',
  'growth.endpointObserved': 'Filled endpoints are observed; hollow endpoints await field verification',
  'growth.baselineMismatch': 'Weather summaries are evaluated at the analysis baseline. Update the baseline to match this production date.',
  'growth.flower_risk_days_warn': 'Risk days for watch level (blank disables)',
  'growth.flower_risk_days_high': 'Risk days for high level (blank disables)',
  'growth.flower_clear_days_min': 'Minimum checked non-risk days (blank disables)',
  'growth.brushPlots': 'Select rows by dragging',
  'growth.heatUnit': '°C·d',
  'growth.analysisSettings': 'Analysis settings',
  'growth.noAssociatedStation': 'No confirmed station association',
  'growth.sourceMissing': 'Data missing',
  'growth.ganttTitle': 'Season growth timeline',
  'growth.ganttSubtitle': 'Compare field observations, calendar estimates, and annual plan reference windows across plots.',
  'growth.ganttShowReference': 'Annual plan reference',
  'growth.ganttCollapseAll': 'Collapse groups',
  'growth.ganttExpandAll': 'Expand groups',
  'growth.ganttClickInspect': 'Select a plot to open details',
  'growth.ganttSharedRefHint': 'Jointing and booting share the June annual plan reference window and are shown as overlapping reference tracks.',
  'growth.floweringTitle': 'Parent flowering time matching',
  'growth.floweringSubtitle': 'Compare pollen and silk dates, overlap and field evidence; select a plot for manual review',
  'growth.flowerOutcomeLabel': 'Pollination outcome',
  'growth.flowerOutcomePending': 'Pending field verification',
  'growth.flowerWxRiskLabel': 'Pollination weather risk',
  'growth.flowerMatchLabel': 'Flowering match',
  'growth.flowerDailyPendingHint': 'Daily pollination weather risk is unavailable. Showing flowering overlap and interval weather evidence when available.',
  'growth.townsTitle': 'Town situation dashboard',
  'growth.townsTabOverview': 'Town progress & risk',
  'growth.townsTabWeather': 'Stage weather details',
  'growth.townRiskCol': 'Risks & pending',
  'growth.townLeadPrefix': 'Lead:',
  'growth.townRiskTag': 'Flowering risk',
  'growth.townImminentTag': 'Due in 5d',
  'growth.townAllNormal': 'On track',
  'growth.exportTowns': 'Export town summary',
  'growth.exportStageStats': 'Export stage CSV',
  'growth.allTowns': 'All towns',
  'growth.searchStagePlot': 'Filter plot or variety...',
  'growth.statsAsOf': 'As of {day} · v{version}',
  'growth.statsUnavailableSummary': '{count} plot(s) missing confirmed station',
  'growth.statsRowSummary': '{shown} / {total} rows',
  'growth.statsPagePrev': 'Previous',
  'growth.statsPageNext': 'Next',
  'growth.statsEmptyFilter': 'No matching stage statistics.',
  'growth.statsBasisLabel': 'Methodology',
  'growth.townsSubtitle': 'Compare in-field area, sowing progress, growth stage mix, and flowering status by town. Select a town to focus on the map.',
  'growth.townsDrillAction': 'Focus on map',
  'growth.plotCountMeta': 'plots',
  'growth.searchKeyword': 'Keyword',
  'growth.guideToggle': 'Guide',
  'growth.sourceShortObserved': 'Observed',
  'growth.sourceShortVerified': 'Verified',
  'growth.sourceShortOnset': 'Ongoing',
  'growth.sourceShortCalendar': 'Estimated',
  'growth.sourceShortPlan': 'Plan ref',
  'growth.sourceShortMissing': 'Missing',
  'growth.legendStyleLabel': 'Bar style:',
  'growth.weatherTemp': 'Temp',
  'growth.weatherRain': 'Rain',
  'growth.weatherToggle': 'Weather',
  'growth.noFutureForecast': 'No future forecast',
  'growth.obsDate': 'Date',
  'growth.cancelEdit': 'Cancel',
  'growth.weatherBoardShort': 'Weather board',
  'growth.stageWeatherShort': 'Stage weather',
  'growth.heatShort': '≥10°C heat',
  'growth.rainShort': 'Rain',
  'growth.hotDaysShort': '≥35°C days',
  'growth.evOverlap': 'Overlap',
  'growth.evRisk': 'Risk',
  'growth.evClear': 'Clear',
  'growth.evMissing': 'Unknown',
  'growth.evMissingShort': 'Missing',
  'growth.elem_tmax': 'Max temp',
  'growth.elem_tmin': 'Min temp',
  'growth.elem_tmean': 'Mean temp',
  'growth.elem_cold': '3-day mean',
  'growth.elem_rain': 'Daily rain',
  'growth.elem_five_day_rain': '5-day rain',
  'growth.elem_wind': 'Max wind',
  'growth.elem_humidity': 'Humidity',
  'growth.elem_soil_moisture': 'Soil moisture',
  'growth.reminderExpected': 'Expected {date} → {stage}',
  'growth.reminderDaysRemaining': '{days}d left',
  'growth.reminderToday': 'Due today',
  'growth.reminderBasisLabel': 'Expected basis',
  'growth.reminderBasisCalendar': 'Plot calendar',
  'growth.reminderBasisManual': 'Manual verification',
  'growth.reminderBasisPlan': 'Annual plan reference',
  'growth.reminderRisksLabel': 'Stage core risks (annual plan)',
  'growth.reminderFocusLabel': 'Service focus',
  'growth.reminderStatusLabel': 'Status',
  'growth.reminderPending': 'Pending',
  'growth.includedPlotsScope': 'Included plots',
  'growth.townStageAreaCol': 'Current stage area mix',
  'growth.townImminentAreaCol': 'Transition area',
  'growth.townWatchScopeNote': 'Stage mix follows the selected parent; transition area is deduplicated once per plot across both parents.',
  'gov.landIdle': 'Off-season',
  'gov.landPlanted': 'In season',
  'gov.tplAdd': 'New template',
  'gov.tplEdit': 'Edit template',
  'gov.tplLoading': 'Loading service templates…',
  'gov.tplEmpty': 'No service product templates configured.',
  'gov.tplSelectHint': 'Select a template on the left to inspect or configure it.',
  'gov.tplReportType': 'Report type',
  'gov.tplStatus': 'Status',
  'gov.tplStatusEffective': 'Effective',
  'gov.tplStatusDraft': 'Draft',
  'gov.tplStatusDisabled': 'Disabled',
  'gov.tplVariablesTitle': 'Variable dictionary',
  'gov.tplVarKey': 'Key',
  'gov.tplVarLabel': 'Label',
  'gov.tplVarDefault': 'Default',
  'gov.tplVarRequired': 'Required',
  'gov.tplVarOptional': 'Optional',
  'gov.tplAddVar': 'Add variable',
  'gov.tplRemove': 'Remove',
  'gov.tplSectionsTitle': 'Report sections',
  'gov.tplSectionCode': 'Section code',
  'gov.tplSectionTitle': 'Section title',
  'gov.tplSectionBody': 'Template body',
  'gov.tplAddSection': 'Add section',
  'gov.tplMoveUp': 'Move up',
  'gov.tplMoveDown': 'Move down',
  'gov.tplPreviewTitle': 'Live render preview',
  'gov.tplPreviewMissing': 'Missing required variables: {fields}',
  'gov.tplPreviewPlaceholder': 'Enter sample value for {field}',
  'gov.tplCreateTitle': 'Create service template',
  'gov.tplIdLabel': 'Template ID (optional)',
  'gov.tplVersionLabel': 'Version',
  'gov.tplNameLabel': 'Template name',
  'gov.tplSaved': 'Service template saved',
  'gov.tplValidationName': 'Template name and report type are required',
  'gov.tplValidationSections': 'Add at least one complete section (code, title, and body)',
  'gov.tplValidationVars': 'Variable keys must be non-empty and unique',
  'gov.tplSectionSummary': '{sections} sections · {required} required',
  'unit.windSpeed': 'm/s',
  'unit.precipitation': 'mm',
  'layer.button': 'Layers',
  'plot.stationShort': 'Station',
  'plot.forecastShort': 'Forecast',
  'plot.riskShort': 'Risk',
  'map.zoomIn': 'Zoom in',
  'map.zoomOut': 'Zoom out',
  'map.resetView': 'Reset view',
  'grid.loadFailed': 'Failed to load forecast grid',
  'grid.windLoadFailed': 'Failed to load wind flow',
  'risk.loadFailed': 'Failed to evaluate plot risks',
  'panel.obsLoadFailed': 'Failed to load station observation series',
  'panel.obsBadge': 'Historical obs',
  'panel.fcstBadge': 'Forecast',
  'layer.sectionBaseMap': 'Map style',
  'layer.sectionMetrics': 'Display metric',
  'layer.sectionOverlays': 'Map layers',
  'layer.sectionGridExtras': 'Forecast grid elements',
  'layer.sectionClipRegion': 'Display boundary',
  'workbench.pullUpDetails': 'Expand chart & assessment',
  'workbench.collapseDetails': 'Collapse panel',
  'workbench.expandSheet': 'Expand height',
  'workbench.restoreSheet': 'Default height',
  'workbench.clearSearch': 'Clear search',
  'legend.stations': 'Stations',
  'legend.plots': 'Plots',
  'panel.collapse': 'Collapse chart',
  'panel.expandChart': 'Expand chart',
  'panel.riskPeak24h': '24h peak',
  'module.placeholderBadge': 'Shell ready',
  'module.placeholderScopeLabel': 'Planned scope:',
  'module.placeholderHint': 'This module shell is reserved in the center workspace while you continue collaborating in the conversation pane on the right.',
  'module.growthMonitor.navTitle': 'Growth monitoring',
  'module.growthMonitor.pageTitle': 'Growth stage monitoring',
  'module.growthMonitor.pageSubtitle': 'Plot stages, parent progress, flowering timing, stage weather statistics and transition reminders.',
  'module.growthMonitor.scope': 'Plot stages, parent progress, flowering timing, stage weather statistics and transition reminders',
  'module.disasterAssess.navTitle': 'Disaster assessment',
  'module.disasterAssess.pageTitle': 'Disaster monitoring and assessment',
  'module.disasterAssess.pageSubtitle': 'Monitor spatial risk distribution, threshold triggers, disaster events, and post-disaster impact assessment.',
  'module.disasterAssess.scope': 'Risk distribution, threshold triggers, disaster events, post-disaster impact assessment',
  'module.farmingGuide.navTitle': 'Farming guidance',
  'module.farmingGuide.pageTitle': 'Farming operation guidance',
  'module.farmingGuide.pageSubtitle': 'Provide field operation measures and weather windows across sowing, frost protection, irrigation, detasseling, and harvest.',
  'module.farmingGuide.scope': 'Sowing, frost protection, irrigation, detasseling and pollination, harvest and drying measures and windows',
  'products.tabReview': 'Review & publish',
  'products.tabStageAnalysis': 'Stage analysis & summary',
  'products.tabMaterialGen': 'Material generation',
  'products.tabHistoryArchive': 'Historical archive',
  'products.tabServiceStats': 'Service statistics',
  'products.stageAnalysis.subtitle': 'Periodic production analysis and seasonal agrometeorological summaries.',
  'products.stageAnalysis.scope': 'Stage-by-stage weather review, crop progress analysis, production summary reports',
  'products.materialGen.subtitle': 'Template-driven drafting and assembly of service materials.',
  'products.materialGen.scope': 'Structured bulletin drafting, thematic map assembly, citation binding',
  'products.historyArchive.subtitle': 'Published service product history and version retrieval.',
  'products.historyArchive.scope': 'Historical product lookup, issued versions, export record traceability',
  'products.serviceStats.subtitle': 'Delivery counts, timeliness, and coverage metrics for service products.',
  'products.serviceStats.scope': 'Issuance volume, channel delivery rate, timeliness and review turnaround statistics',
  'config.navTitle': 'Business config',
  'config.pageTitle': 'Business configuration',
  'config.pageSubtitle': 'Manage plot archives, knowledge base, rule thresholds, templates, annual plans, service targets, and channels.',
  'config.tabArchive': 'Plot archive',
  'config.tabKnowledge': 'Knowledge base',
  'config.tabRules': 'Rule thresholds',
  'config.tabTemplates': 'Template config',
  'config.tabAnnualPlan': 'Annual plan',
  'config.tabServiceTargets': 'Service targets',
  'config.tabChannels': 'Channel config',
  'config.annualPlan.subtitle': 'Configure annual seed-corn meteorological service schedules and seasonal milestones.',
  'config.annualPlan.scope': 'Annual service calendar, seasonal task plans, key milestone triggers',
  'config.serviceTargets.subtitle': 'Maintain agricultural enterprises, planting bases, and subscriber recipient lists.',
  'config.serviceTargets.scope': 'Enterprises, base contacts, plot bindings, subscription preferences',
  'config.channels.subtitle': 'Configure service product distribution channels and delivery receipts.',
  'config.channels.scope': 'Portal, SMS, WeCom/WeChat, and batch distribution channel parameters',
  'collab.audienceGroupLabel': 'Target service audience',
  'collab.audienceMeteorology': 'Meteorology',
  'collab.audienceAgriculture': 'Agriculture dept',
  'collab.audienceGrower': 'Growers & enterprises',
  'collab.pinnedContextLabel': 'Locked: {label}',
  'collab.candidateContextLabel': 'Viewing: {label}',
  'collab.globalContextLabel': 'Global Q&A (no locked object)',
  'collab.attachCandidate': 'Bind to turn',
  'collab.dismissCandidate': 'Dismiss current page hint',
  'collab.unbindContext': 'Unbind locked context',
  'collab.switchToCurrentPage': 'Switch to current page: {label}',
  'collab.quickProductCheck': 'Check draft vs facts',
  'collab.quickProductCheckPrompt': 'Check whether the current product section matches the recorded assessment facts, rule thresholds, and review markers.',
  'collab.quickProductGrower': 'Rewrite for growers',
  'collab.quickProductGrowerPrompt': 'Rewrite this section for growers and seed enterprises with clear conclusion, actions, and time window using propose_product_section_patch.',
  'collab.quickProductDeriveAgri': 'Derive agriculture edition',
  'collab.quickProductDeriveAgriPrompt': 'Derive an agriculture-department decision edition from this source product using generate_service_product_draft while preserving all same-source facts.',
  'collab.quickWeatherExplain': 'Explain current view',
  'collab.quickWeatherExplainPrompt': 'Summarize the key meteorological signals and seed-corn impact for this object.',
  'collab.quickWeatherDraft': 'Draft bulletin from view',
  'collab.quickWeatherDraftPrompt': 'Draft an agricultural weather bulletin based on this object and its latest risk assessment.',
  'proposal.cardTitle': 'AI section edit proposal',
  'proposal.metaSummary': '{id} · lock {lock} · {status}',
  'proposal.statusPending': 'Pending review',
  'proposal.statusStaged': 'Adopted (unsaved)',
  'proposal.statusSaved': 'Saved · v{version}',
  'proposal.statusRejected': 'Rejected',
  'proposal.statusStale': 'Stale',
  'proposal.openInReview': 'Compare in review workbench',
  'proposal.reject': 'Reject',
  'proposal.stageToEditor': 'Adopt into editor (unsaved)',
  'proposal.overwriteLocalAndStage': 'Discard local edit & adopt',
  'proposal.forceAdoptWithoutBaseline': 'Confirm overwrite without baseline',
  'proposal.copySuggestion': 'Copy suggestion',
  'proposal.copied': 'Copied',
  'proposal.currentEditorLabel': 'Current editor text',
  'proposal.aiSuggestedLabel': 'AI proposed text',
  'proposal.localConflictWarn': 'Local unsaved edits changed after this proposal was requested. Compare carefully before overwriting.',
  'proposal.missingBaselineWarn': 'This proposal does not carry a verified text baseline digest. Ordinary one-click adoption is disabled; compare carefully before overwriting.',
  'proposal.staleWarn': 'Server version or status changed since this proposal was generated. One-click adoption is disabled.',
  'proposal.stagedNotice': 'Adopted into the local editor (not saved yet). Click Save draft to commit.',
  'proposal.savedNotice': 'Committed in product version v{version} (lock {lock}).',
  'products.aiPolish': 'AI polish',
  'products.aiFactCheck': 'AI fact check',
  'products.aiGrowerTone': 'Grower tone',
  'products.aiPolishPrompt': 'Polish this section for clarity and propose the revision via propose_product_section_patch without altering meteorological facts.',
  'products.aiFactCheckPrompt': 'Verify this section against the saved assessment facts, rule thresholds, and citations, then point out any discrepancy.',
  'products.aiGrowerTonePrompt': 'Rewrite this section in concise grower-friendly tone (conclusion + action + time window) and propose it via propose_product_section_patch.',
  'products.deriveAgriculture': 'Derive agriculture edition',
  'products.deriveGrower': 'Derive grower edition',
  'products.derivePrompt': 'Derive a {audience} edition from source product {sourceId} via generate_service_product_draft (pass source_product_id="{sourceId}" and audience="{audienceCode}"), keeping all same-source assessments, maps, and citations unchanged.',
  'products.derivedFrom': 'Derived from {id}',
  'products.localDraftRecovered': 'Restored unsaved local edits ({count} staged AI proposal(s)). Review and click Save draft, or discard local edits.',
  'products.localDraftStale': 'Found an unsaved local draft from an older server version (lock {lock}). Server content is kept; discard the old draft when ready.',
  'products.discardLocalDraft': 'Discard local draft',
  'products.remoteUpdatedBanner': 'A newer server version (lock {lock}) is available while you have unsaved edits.',
  'products.reloadServerVersion': 'Reload server version',
  'products.unsavedBadge': 'Unsaved local edits',
  'disaster.workspaceTabsLabel': 'Disaster monitoring workspaces',
  'disaster.workspace.monitoring': 'Risk monitoring',
  'disaster.workspace.events': 'Verification & impact',
  'disaster.viewTabsLabel': 'Risk monitoring views',
  'disaster.view.map': 'Risk map',
  'disaster.view.list': 'Trigger list',
  'disaster.view.towns': 'Town summary',
  'disaster.runScan': 'Run scan',
  'disaster.scanning': 'Scanning…',
  'disaster.noScansOption': 'No scan batches yet',
  'disaster.scenarioClockBadge': 'Scenario {scenario} · {time}',
  'disaster.forecast15dNotice': '15-day forecast selected: upstream coverage is currently limited; uncovered periods are reported as insufficient data.',
  'disaster.crossStageBadge': 'Cross-stage',
  'disaster.approachingUnconfigured': 'Approaching: unconfigured',
  'disaster.filter.batch': 'Batch',
  'disaster.filter.track': 'Track',
  'disaster.filter.forecastWindow': 'Forecast',
  'disaster.filter.obsWindow': 'Observed',
  'disaster.filter.hazard': 'Hazard',
  'disaster.filter.town': 'Town',
  'disaster.filter.level': 'Level',
  'disaster.filter.landStatus': 'Land',
  'disaster.filter.allOption': 'All',
  'disaster.track.all': 'All tracks',
  'disaster.track.forecast': 'Forecast',
  'disaster.track.observation': 'Observed',
  'disaster.window.fc72': 'Next 3 days',
  'disaster.window.fc168': 'Next 7 days',
  'disaster.window.fc360': 'Next 15 days',
  'disaster.window.obs24': 'Past 24h',
  'disaster.window.obs72': 'Past 3 days',
  'disaster.window.obs168': 'Past 7 days',
  'disaster.hazard.heat_stress': 'Heat stress',
  'disaster.hazard.low_temperature': 'Low temperature',
  'disaster.hazard.early_frost': 'Early frost',
  'disaster.hazard.continuous_rain': 'Continuous rain',
  'disaster.hazard.heavy_rain': 'Heavy rain',
  'disaster.hazard.high_wind': 'High wind',
  'disaster.hazard.wind_rain_lodging': 'Wind & rain lodging',
  'disaster.hazard.drought': 'Drought',
  'disaster.level.critical': 'Critical',
  'disaster.level.high': 'High',
  'disaster.level.moderate': 'Moderate',
  'disaster.level.low': 'Low',
  'disaster.level.none': 'No risk',
  'disaster.level.insufficient': 'Insufficient data',
  'disaster.level.preSowing': 'Pre-sowing',
  'disaster.level.notApplicable': 'Not applicable',
  'disaster.tier.exceeded': 'Exceeded',
  'disaster.tier.met': 'Met',
  'disaster.tier.approaching': 'Approaching',
  'disaster.tier.notMet': 'Not met',
  'disaster.tier.insufficient': 'Insufficient',
  'disaster.land.sown': 'Sown',
  'disaster.land.notSown': 'Not sown',
  'disaster.land.sowingUnconfirmed': 'Sowing unconfirmed',
  'disaster.land.harvested': 'Harvested',
  'disaster.land.fallow': 'Fallow',
  'disaster.scanStatus.pending': 'Pending',
  'disaster.scanStatus.running': 'Running',
  'disaster.scanStatus.completed': 'Completed',
  'disaster.scanStatus.partial': 'Partial',
  'disaster.scanStatus.failed': 'Failed',
  'disaster.scanStatus.timedOut': 'Timed out',
  'disaster.scanStatus.cancelled': 'Cancelled',
  'disaster.map.legendLabel': 'Plot risk legend',
  'disaster.map.hazardCountBadge': '{count} hazard(s)',
  'disaster.list.observationTitle': 'Observed threshold triggers',
  'disaster.list.observationHint': 'Already met in observations; used for subsequent impact assessment.',
  'disaster.list.forecastTitle': 'Forecast threshold triggers',
  'disaster.list.forecastHint': 'Projected to meet thresholds; used for preventive defense.',
  'disaster.list.emptyTrack': 'No matching triggers in this track.',
  'disaster.col.plot': 'Plot',
  'disaster.col.stage': 'Stage',
  'disaster.col.hazard': 'Hazard / rule',
  'disaster.col.levelTier': 'Level / tier',
  'disaster.col.metric': 'Metric / detail',
  'disaster.col.window': 'Matched window',
  'disaster.col.actions': 'Actions',
  'disaster.action.inspect': 'Inspect',
  'disaster.action.openFarming': 'Farming',
  'disaster.action.draftBrief': 'Trigger brief',
  'disaster.filter.scenario': 'Scenario',
  'disaster.scenario.liveOption': 'Live data',
  'disaster.scenario.panoramicTag': '[Panoramic]',
  'disaster.scenario.singleTag': '[Single plot]',
  'disaster.warning.barLabel': 'Official weather warnings',
  'disaster.warning.countBadge': '{count} active warnings',
  'disaster.warning.mockBadge': 'Simulated',
  'disaster.warning.granularityHint': 'Matched by county code {code}',
  'disaster.warning.granularityNotice': 'Matched by county-level administrative code ({code}), not township or polygon geometry.',
  'disaster.warning.draftAction': 'Draft impact assessment',
  'disaster.warning.drafted': 'Draft sent',
  'disaster.warning.expand': 'Details',
  'disaster.warning.collapse': 'Collapse',
  'disaster.warning.areaLabel': 'Area',
  'disaster.warning.timeLabel': 'Valid window',
  'disaster.warning.affectedPlots': 'Linked plots: {count}',
  'disaster.warning.noStageData': 'No growth stage breakdown loaded',
  'disaster.warning.loadFailed': 'Failed to load warnings: {message}',
  'disaster.warning.severity.red': 'Red',
  'disaster.warning.severity.orange': 'Orange',
  'disaster.warning.severity.yellow': 'Yellow',
  'disaster.warning.severity.blue': 'Blue',
  'disaster.warning.severity.unknown': 'Unknown',
  'disaster.warning.mockPromptTag': '[Simulated warning, not official] ',
  'disaster.warning.draftPrompt': '{mockTag}Draft an agricultural impact assessment and defense advice for QingTongxia seed corn based on this warning (do not auto-publish):\nHeadline: {headline}\nSeverity: {severity}\nArea: {area}\nWindow: {issuedAt} ~ {expiresAt}\nLinked plots: {plotCount} ({stages})\nContent: {content}',
  'disaster.brief.draftPrompt': 'Draft a concise one-page threshold trigger brief (for review only):\nTrack: {track}\nPlot: {plot} ({plotId}, {town})\nGrowth stage: {stage}\nHazard: {hazard}\nRule: {rule}\nEffective level/Tier: {level} / {tier}\nOriginal rule level: {originalLevel}\nReview: {reviewStatus}\nDetail: {detail}',
  'disaster.action.openGrowth': 'Growth stage',
  'disaster.inspector.ariaLabel': 'Plot risk inspector',
  'disaster.inspector.title': 'Plot risk summary',
  'disaster.inspector.empty': 'Select a plot on the map or trigger list to inspect assessments.',
  'disaster.inspector.area': 'Declared area',
  'disaster.inspector.noAssessments': 'No assessments recorded for this plot in the selected track.',
  'disaster.inspector.triggeredSummary': 'Triggered: {triggered} · Approaching: {approaching}',
  'disaster.placeholder.towns': 'Town summary table and thematic map export will be added in slice S2.',
  'disaster.placeholder.events': 'Disaster event verification ledger and template B drafting will be added in slice S4.',
  'disaster.placeholder.inspectorDetail': 'Full rule-by-rule comparison, manual review, and plot history will be added in slice S2.',
  'disaster.error.loadScan': 'Failed to load risk scan batch.',
  'disaster.error.runScan': 'Failed to run risk scan.',
  'disaster.error.serviceUnavailable': 'Risk scan service is unavailable.',
  'disaster.retryFailed': 'Retry failed ({count})',
  'disaster.retryingFailed': 'Retrying…',
  'disaster.error.retryFailed': 'Failed to retry failed plot assessments.',
  'disaster.towns.policyHint': 'Aggregated from frozen plot snapshots without area-ratio down-ranking. Highest level, per-level breakdown, and unassessed area are shown side by side.',
  'disaster.towns.observationTitle': 'Observation town risk summary',
  'disaster.towns.forecastTitle': 'Forecast town risk summary',
  'disaster.towns.empty': 'No township summary records match the current filters.',
  'disaster.towns.colTown': 'Township',
  'disaster.towns.colHighest': 'Highest level',
  'disaster.towns.colTotal': 'Total',
  'disaster.towns.colAssessed': 'Assessed',
  'disaster.towns.colUnassessed': 'Unassessed',
  'disaster.towns.colPreSowing': 'Pre-sowing',
  'disaster.towns.colNotApplicable': 'Not applicable',
  'disaster.towns.colHazards': 'Hazards',
  'disaster.towns.colStages': 'Stages',
  'disaster.towns.exportMap': 'Export thematic map',
  'disaster.towns.exportingMap': 'Rendering…',
  'disaster.towns.exportError': 'Failed to render risk thematic map.',
  'disaster.towns.exportNoData': 'No plot assessments available in this track to render.',
  'disaster.towns.downloadMap': 'Download PNG',
  'disaster.towns.closePreview': 'Close preview',
  'disaster.towns.plotCountUnit': '{count} plots',
  'disaster.towns.mapTitle': 'QingTongxia {track} risk distribution',
  'disaster.inspector.tabCurrent': 'Current batch',
  'disaster.inspector.tabHistory': 'History',
  'disaster.inspector.tabsLabel': 'Inspector sections',
  'disaster.inspector.station': 'Station',
  'disaster.inspector.variety': 'Variety',
  'disaster.inspector.landStatus': 'Land status',
  'disaster.inspector.loadingDetail': 'Loading immutable snapshot…',
  'disaster.inspector.loadDetailError': 'Failed to load assessment snapshot.',
  'disaster.inspector.demoParamNotice': 'Uses demonstration (unverified) rule thresholds.',
  'disaster.inspector.missingElements': 'Missing elements: {items}',
  'disaster.inspector.rulesHeading': 'Rule-by-rule comparison',
  'disaster.inspector.noRules': 'No rule evaluations were recorded for this interval.',
  'disaster.inspector.peak': 'Peak {value}',
  'disaster.inspector.durationHours': '{hours} h',
  'disaster.inspector.durationDays': '{days} d',
  'disaster.inspector.sourceRef': 'Source',
  'disaster.inspector.assumptions': 'Modeling assumptions (unverified)',
  'disaster.inspector.advisory': 'Advisory conditions',
  'disaster.inspector.archiveHeading': 'Replay input archive',
  'disaster.inspector.archiveUri': 'Archive URI',
  'disaster.inspector.archiveNone': 'No immutable archive recorded for this snapshot.',
  'disaster.inspector.reviewHeading': 'Manual review',
  'disaster.inspector.reviewStatus': 'Decision',
  'disaster.inspector.overrideLevel': 'Override level',
  'disaster.inspector.reviewComment': 'Comment',
  'disaster.inspector.reviewCommentPlaceholder': 'Record field evidence or review rationale',
  'disaster.inspector.submitReview': 'Save review',
  'disaster.inspector.submittingReview': 'Saving…',
  'disaster.inspector.reviewSaved': 'Review appended to immutable snapshot.',
  'disaster.inspector.reviewError': 'Failed to submit manual review.',
  'disaster.inspector.overrideRequired': 'Select an override risk level before saving.',
  'disaster.inspector.reviewHistory': 'Review trail',
  'disaster.inspector.noReviewHistory': 'No review entries yet.',
  'disaster.inspector.historyEmpty': 'No historical risk assessments found for this plot.',
  'disaster.inspector.historyLoading': 'Loading plot history…',
  'disaster.inspector.historyError': 'Failed to load historical assessments.',
  'disaster.inspector.historyRefresh': 'Refresh',
  'disaster.inspector.viewingHistorical': 'Viewing historical snapshot {id}',
  'disaster.proof.provenTriggered': 'Proven triggered',
  'disaster.proof.provenNotTriggered': 'Proven not triggered',
  'disaster.proof.insufficient': 'Insufficient data',
  'disaster.review.unreviewed': 'Unreviewed',
  'disaster.review.confirmed': 'Confirmed',
  'disaster.review.overridden': 'Overridden',
  'disaster.review.originalLevel': 'Original rule level: {level}',
  'disaster.review.rejected': 'Rejected',
  'disaster.action.registerEvent': 'Register disaster event',
  'disaster.action.registeringEvent': 'Registering…',
  'disaster.events.defaultTriggerTitle': '{hazard} event — {plot}',
  'disaster.events.defaultWarningTitle': '{headline} impact verification',
  'disaster.eventStatus.pending_verification': 'Pending verification',
  'disaster.eventStatus.verifying': 'Verifying',
  'disaster.eventStatus.verified': 'Verified',
  'disaster.eventStatus.assessed': 'Assessed',
  'disaster.eventStatus.closed': 'Closed',
  'disaster.eventStatus.dismissed': 'Dismissed',
  'disaster.eventSource.scan': 'Observation trigger',
  'disaster.eventSource.warning': 'Official warning',
  'disaster.eventSource.manual': 'Manual entry',
  'disaster.verifyStatus.pending': 'Pending',
  'disaster.verifyStatus.confirmed_affected': 'Confirmed affected',
  'disaster.verifyStatus.not_affected': 'Not affected',
  'disaster.severity.none': 'Unspecified',
  'disaster.severity.light': 'Light',
  'disaster.severity.moderate': 'Moderate',
  'disaster.severity.severe': 'Severe',
  'disaster.events.ledgerTitle': 'Disaster event ledger',
  'disaster.events.filterStatus': 'Event status',
  'disaster.events.filterHazard': 'Hazard',
  'disaster.events.newManual': 'New manual event',
  'disaster.events.cancelNew': 'Cancel',
  'disaster.events.createSubmit': 'Create event',
  'disaster.events.creating': 'Creating…',
  'disaster.events.fieldTitle': 'Event title',
  'disaster.events.fieldTitlePlaceholder': 'e.g. July 18 heat stress field check',
  'disaster.events.fieldHazard': 'Hazard type',
  'disaster.events.fieldNote': 'Initial note',
  'disaster.events.fieldNotePlaceholder': 'Optional field report or background',
  'disaster.events.fieldPlots': 'Initial plots',
  'disaster.events.titleRequired': 'Enter an event title before creating',
  'disaster.events.emptyLedger': 'No disaster events match the current filters',
  'disaster.events.loadingList': 'Loading disaster events…',
  'disaster.events.loadingDetail': 'Loading event details…',
  'disaster.events.selectPrompt': 'Select an event from the ledger to verify plots and draft Template B',
  'disaster.events.plotProgress': '{verified}/{total} plots verified',
  'disaster.events.affectedAreaSummary': '{area} mu confirmed',
  'disaster.events.productBadge': 'Product {id}',
  'disaster.events.refresh': 'Refresh',
  'disaster.events.errorLoad': 'Failed to load disaster events',
  'disaster.events.errorCreate': 'Failed to create disaster event',
  'disaster.verify.sectionTitle': 'Plot-by-plot field verification',
  'disaster.verify.statusLabel': 'Event status',
  'disaster.verify.updateStatus': 'Update status',
  'disaster.verify.statusUpdated': 'Event status updated',
  'disaster.verify.evidenceTitle': 'Frozen evidence snapshot',
  'disaster.verify.evidenceEmpty': 'No frozen evidence snapshot attached',
  'disaster.verify.summaryConfirmedPlots': 'Confirmed affected plots',
  'disaster.verify.summaryConfirmedArea': 'Confirmed affected area',
  'disaster.verify.summaryTotalArea': 'Total linked area',
  'disaster.verify.muUnit': '{value} mu',
  'disaster.verify.plotCountUnit': '{count} plots',
  'disaster.verify.addPlotLabel': 'Add plot to event',
  'disaster.verify.addPlotPlaceholder': 'Select a plot',
  'disaster.verify.addPlotBtn': 'Add plot',
  'disaster.verify.emptyPlots': 'No plots are linked to this event yet',
  'disaster.verify.fieldStatus': 'Verification',
  'disaster.verify.fieldArea': 'Affected area (mu)',
  'disaster.verify.areaCapHint': 'Max {max} mu (declared plot area)',
  'disaster.verify.areaExceedsError': 'Affected area cannot exceed declared area ({max} mu)',
  'disaster.verify.areaNegativeError': 'Affected area must be zero or greater',
  'disaster.verify.fieldSeverity': 'Severity',
  'disaster.verify.fieldNotes': 'Field notes',
  'disaster.verify.fieldNotesPlaceholder': 'Record field symptoms, pollination loss, or lodging ratio',
  'disaster.verify.savePlot': 'Save verification',
  'disaster.verify.savingPlot': 'Saving…',
  'disaster.verify.removePlot': 'Remove',
  'disaster.verify.plotSaved': 'Plot verification saved',
  'disaster.verify.plotRemoved': 'Plot removed from event',
  'disaster.verify.verifiedMeta': 'Verified by {user} at {time}',
  'disaster.verify.unverifiedMeta': 'Not verified yet',
  'disaster.verify.revisionTrail': 'Revision history ({count})',
  'disaster.verify.errorSave': 'Failed to save plot verification',
  'disaster.draft.sectionTitle': 'Template B disaster impact draft',
  'disaster.draft.generateBtn': 'Auto-draft sections 1–3 & 6',
  'disaster.draft.regenerateBtn': 'Regenerate auto sections',
  'disaster.draft.generating': 'Drafting…',
  'disaster.draft.generatedAt': 'Draft updated {time}',
  'disaster.draft.autoGroupTitle': 'Auto-drafted factual sections (1–3)',
  'disaster.draft.autoGroupHint': 'Read-only assembly from verified plots and frozen observation evidence',
  'disaster.draft.autoEmpty': 'Click auto-draft to assemble sections 1–3 from verified records',
  'disaster.draft.manualGroupTitle': 'Manual assessment sections (4–5)',
  'disaster.draft.manualPreserveHint': 'Regenerating auto-drafted sections never overwrites saved manual content',
  'disaster.draft.section4Label': '4. Yield and quality impact',
  'disaster.draft.section4Placeholder': 'Assess seed-setting rate, 1000-grain weight, or germination impact',
  'disaster.draft.section5Label': '5. Field recovery and remedial measures',
  'disaster.draft.section5Placeholder': 'Specify irrigation, foliar nutrition, drainage, or pest prevention steps',
  'disaster.draft.saveManualBtn': 'Save manual sections',
  'disaster.draft.savingManual': 'Saving…',
  'disaster.draft.manualSaved': 'Manual sections 4–5 saved',
  'disaster.draft.forecastGroupTitle': 'Forecast auto-draft section (6)',
  'disaster.draft.needsReviewBadge': 'Requires staff review',
  'disaster.draft.forecastEmpty': 'Generate draft to populate secondary risk outlook from the forecast track',
  'disaster.draft.originAuto': 'Auto',
  'disaster.draft.originManual': 'Manual',
  'disaster.draft.originForecast': 'Forecast draft',
  'disaster.draft.submitBtn': 'Submit for review',
  'disaster.draft.submitting': 'Submitting…',
  'disaster.draft.manualRequiredError': 'Complete both manual sections 4 and 5 before submitting for review',
  'disaster.draft.submitSuccess': 'Draft created ({productId}), pending review and sign-off in service products',
  'disaster.draft.openProductBtn': 'Open in service products',
  'disaster.draft.errorDraft': 'Failed to generate Template B draft',
  'disaster.draft.errorSubmit': 'Failed to submit draft for review',
}

/** Chinese agricultural scene messages. */
export const zh: Record<SceneKey, string> = {
  'analysis.loading': '正在整理分析结果…',
  'analysis.unavailable': '分析结果暂不可用',
  'analysis.csv': '下载 CSV',
  'analysis.png': '保存图表 PNG',
  'analysis.chart': '分析图表',
  'analysis.table': '分析表格',
  'analysis.map': '地图',
  'analysis.locate': '定位',
  'analysis.missing': '缺测',
  'analysis.empty': '没有匹配记录',
  'analysis.pages': '表格分页',
  'analysis.previous': '上一页',
  'analysis.next': '下一页',
  'analysis.sources': '来源与限制',
  'delivery.latest': '下载服务端当前版本，审核与签发请在产品工作台完成',
  'delivery.previewUnavailable': '当前记录未包含正文，可下载查看当前文档',
  'delivery.word': '下载当前 Word',
  'delivery.pdf': '下载当前 PDF',
  'delivery.busy': '正在导出…',
  'delivery.failed': '导出失败，请重试',
  'delivery.retry': '重试',
  'delivery.preview': '预览草稿',
  'delivery.review': '草稿 · 待人工审核',
  'delivery.unavailable': '产品结果暂不可用',
  'delivery.workbench': '打开产品工作台',
  'plot.search': '搜索地块、区域或企业', 'plot.noMatches': '没有匹配的地块',
  'plot.location': '位置', 'plot.area': '面积', 'plot.mu': '亩', 'plot.crop': '作物', 'plot.station': '关联站点', 'plot.enterprise': '所属企业',
  'plot.stationAction': '查看关联站点', 'plot.forecastAction': '查看预报', 'plot.riskAction': '查询适用风险',
  'plot.stationPrompt': '先调用 get_plot_details 查询地块 {plot}，再调用 get_station_observations 查看其关联站点 {station} 的实况。',
  'plot.forecastPrompt': '先调用 get_plot_details 查询地块 {plot}，再调用 get_weather_forecast 查询未来72小时预报。',
  'plot.riskPrompt': '请调用 evaluate_agri_risk 对地块 {plot} 开展未来72小时六类灾害风险研判，并附带生成正式气象专题图，说明命中规则、依据与演示阈值属性。',
  'case.loading': '正在查询案例…', 'case.failed': '案例查询失败', 'case.unavailable': '案例详情不可用',
  'case.searchTitle': '历史案例', 'case.mock': '模拟资料', 'case.empty': '没有找到匹配案例',
  'case.matches': '匹配条件', 'case.noFilters': '未指定', 'case.missing': '缺失信息',
  'case.noneRecorded': '未列出', 'case.viewEvidence': '查看引用', 'case.source': '原文', 'case.fullText': '查看全文',
  'case.stagePollination': '抽雄吐丝期', 'case.stageSeedling': '苗期', 'case.stageFilling': '灌浆期', 'case.stageMaturity': '成熟期',
  'case.hazardHeat': '高温', 'case.hazardCold': '低温', 'case.hazardWindRain': '风雨倒伏',
  'case.weather': '天气汇总', 'case.maximum': '最高气温', 'case.minimum': '最低气温', 'case.duration': '过程时长', 'case.soil': '土壤水分', 'case.wind': '最大风速', 'case.rain': '降水量', 'case.classification': '阶段 / 灾种',
  'case.period': '过程时间', 'case.parents': '父本 / 母本进程', 'case.unknown': '未知', 'case.impact': '现场影响',
  'case.recommended': '建议措施', 'case.executed': '实际执行', 'case.outcome': '后续效果', 'case.limitations': '适用限制',
  'row.title': '场景',
  'row.weatherTitle': '气象',
  'row.unknown': '未知操作',
  'panel.title': '地图',
  'panel.guideDescription': '在地图上查看农业气象站和地块，并结合对话查看气象图表',
  'panel.leafletMissing': '地图加载失败，请刷新页面或检查本地 Leaflet 文件是否完整',
  'panel.status': '最近：',
  'panel.idle': '空闲',
  'panel.weatherTitle': '气象图表',
  'panel.noData': '暂无图表数据。',
  'panel.offline': '该站设备离线，暂无观测数据。',
  'panel.close': '关闭',
  'panel.expand': '展开 / 折叠',
  'panel.reopenChart': '展开气象图表',
  'panel.analyze': '深入分析',
  'panel.analyzing': '分析中…',
  'panel.analyzeFailed': '未能连接会话。',
  'panel.analyzePrompt': '分析 {station} {window}的{metrics}情况，并给出农事建议。',
  'panel.metricSeparator': '、',
  'panel.noteLabel': '分析',
  'panel.simulatedData': '模拟数据',
  'panel.ruleVersion': '规则版本',
  'panel.observedAt': '观测时间',
  'panel.snapshotAt': '总览模拟时刻',
  'panel.observationRange': '观测时段',
  'panel.queryRange': '查询时段（起始不含，结束包含）',
  'panel.forecastIssuedAt': '预报起报时间',
  'panel.visibleMetrics': '显示指标',
  'panel.riskSummary': '站点风险摘要',
  'panel.noRisk': '本时段未触发演示阈值。',
  'panel.threshold': '阈值',
  'panel.maximum': '时段最大值',
  'panel.minimum': '时段最小值',
  'panel.triggeredAt': '触发时间',
  'panel.demoDisclaimer': '本结果基于模拟数据和演示规则，仅用于系统功能测试。',
  'panel.dataReady': '场景数据已就绪',
  'panel.stateUpdating': '正在更新看板…',
  'panel.stateUpdateFailed': '看板更新失败，请重试。',
  'panel.reportTitle': '气象服务专报初稿',
  'panel.reportMock': '模拟数据',
  'panel.reportReview': '需人工审核',
  'panel.reportIssuedAt': '起报时间',
  'panel.reportWindow': '预报时效',
  'panel.reportSources': '数据与规则来源',
  'panel.reportInvalid': '专报结果不完整，无法展示',
  'panel.stationLegend': '站点状态',
  'status.normal': '正常',
  'status.warning': '预警',
  'status.danger': '危险',
  'status.offline': '离线',
  'status.no_data': '暂无数据',
  'baseMap.label': '底图',
  'baseMap.satellite': '卫星影像',
  'baseMap.street': '街道地图',
  'baseMap.dark': '深色地图',
  'baseMap.terrain': '地形图',
  'metric.temperature': '气温',
  'metric.humidity': '相对湿度',
  'metric.windSpeed': '风速',
  'metric.precipitation': '降水量',
  'metric.soilMoisture': '土壤湿度',
  'table.station': '站点',
  'table.type': '异常类型',
  'table.current': '当前值',
  'table.threshold': '阈值',
  'table.time': '时间',
  'workbench.navTitle': '气象看板',
  'risk.pending': '尚未评估',
  'grid.coordinates': '东经 {longitude}°，北纬 {latitude}°',
  'workbench.mapDetails': '数据详情与趋势',
  'platform.title': '青铜峡市制种玉米智慧气象服务平台',
  'workbench.pageTitle': '气象看板',
  'workbench.pageSubtitle': '实况、墒情、预报、历史及常年对比。',
  'workbench.modeObservations': '实况监测',
  'workbench.modeForecast': '天气预报',
  'workbench.modeComparison': '历史与常年对比',
  'climate.mock': '模拟数据',
  'climate.presetAnchor': '预设时段按资料截止日所在年、月计算；自定义日期不调整',
  'climate.exportFailed': '图表导出失败，请重试',
  'climate.availabilityLoading': '正在查询逐日资料范围…',
  'climate.availabilityFailed': '无法获取逐日资料范围，请刷新重试',
  'climate.noArchive': '该站尚无已归档的完整日值资料',
  'climate.archiveRange': '逐日资料范围：{start}—{end}',
  'climate.archiveDelayed': '逐日资料存在延迟，最新完整日期：{date}',
  'climate.coverage': '{name}：{valid}/{total} 天，完整率 {percent}%',
  'climate.definitionTitle': '指标口径与对比依据',
  'climate.definitions': '活动积温累加日均温≥10℃时的日均温；高温日按日最高温≥35℃计数；低温日按日最低温<0℃计数；降水按毫米累计。参考日数为多年平均时可出现小数',
  'climate.precipitationDifference': '参考降水大于0时差值显示百分比，等于0时显示毫米差值；其他指标显示绝对差值',
  'climate.basisNote': '常年基准应采用项目核定的参考站与资料版本；指标日数不直接代表作物灾害日数',
  'climate.missingAdvice': '请调整时段、对比基准或补齐日值资料；不完整对比不计算总量差值，不提供导出',
  'climate.exportContext': '查询与统计依据',
  'climate.exportedAt': '导出时间',
  'climate.detailExport': '逐日或分组统计明细，图表累计开关不改变明细数值',
  'climate.trace': '请求编号：{id}',
  'climate.real': '导入日值',
  'climate.reference': '基准站及版本',
  'climate.cross': '跨站参考，差值包含站点间的气候差异。',
  'climate.interpret': '请结合资料来源和对比时段解读各项差异。',
  'climate.interpretPlot': '请结合资料来源、对比时段和当前生育期，解读各项气象差异对制种玉米生长发育的利弊影响',
  'climate.plotContext': '关联地块：{plot} · 品种：{variety}',
  'climate.plotContextWithStage': '关联地块：{plot} · 品种：{variety} · 当前生育期：{stage}',
  'climate.loadFailed': '气候对比查询失败，请检查气象服务后重试。',
  'climate.missing': '所选资料不完整，暂不计算距平。可调整时段或取消缺测的对比项。',
  'climate.noStation': '未找到代表站，请在地图上选择气象站',
  'climate.heat': '≥10℃ 活动积温',
  'climate.rain': '累计降水',
  'climate.hot': '高温日 ≥35℃',
  'climate.cold': '低温日 <0℃',
  'climate.degree': '℃·日',
  'climate.days': '天',
  'climate.recent': '近 10 天',
  'climate.month': '本月',
  'climate.season': '本生长季',
  'climate.year': '今年以来',
  'climate.period': '同比时段',
  'climate.average': '模拟均值',
  'climate.normal': '常年',
  'climate.other': '对比年',
  'climate.daily': '逐日',
  'climate.total': '累计',
  'climate.ten': '按旬',
  'climate.monthly': '按月',
  'climate.diff': '差值',
  'climate.bad': '请选择截至今天、最长 366 天的有效起止日期',
  'climate.skip': '对比统一不计 2 月 29 日',
  'climate.note': '地图显示实况。下方日值和同期均值均为模拟数据，仅供演示。',
  'climate.ai': 'AI 解读',
  'climate.prompt': '仅解读以下模拟数据，概括各项差异，不用于正式报告或农事决策。',
  'climate.failed': '未能发送解读请求，请重试。',
  'climate.detail': '对比明细',
  'climate.viewChart': '趋势图',
  'climate.viewTable': '对比明细',
  'workbench.modeKnowledge': '知识库管理',
  'knowledge.navTitle': '知识库管理',
  'knowledge.pageTitle': '制种知识规程库',
  'knowledge.pageSubtitle': '按七类知识组织制种玉米规程、建议与案例，标注适用生育期、区域与产季时效',
  'knowledge.unavailable': '知识库管理服务暂未连接，请先启动后端服务',
  'knowledge.upload': '上传资料',
  'knowledge.purgeExpired': '清理过期资料',
  'knowledge.purging': '清理中…',
  'knowledge.purgeResult': '已清理 {docs} 份过期资料的检索记录',
  'knowledge.refresh': '刷新',
  'knowledge.kpiTotal': '资料总数',
  'knowledge.kpiSearchable': '已启用',
  'knowledge.kpiPendingReview': '待审核',
  'knowledge.kpiProcessing': '整理中',
  'knowledge.kpiDisabledExpired': '已下架 / 过期',
  'knowledge.kpiActiveVectors': '可检索段落',
  'knowledge.searchPlaceholder': '搜索资料标题、文件名或来源',
  'knowledge.filterCategoryAll': '全部分类',
  'knowledge.filterReviewAll': '全部审核状态',
  'knowledge.filterLifecycleAll': '全部状态',
  'knowledge.filterExpiredOnly': '仅看已过期',
  'knowledge.catMaterial': '资料与规程',
  'knowledge.catRule': '灾害指标规则',
  'knowledge.catGrowthAdvice': '生育期农事建议',
  'knowledge.catCase': '历史案例',
  'knowledge.catExpertExp': '专家经验',
  'knowledge.catTemplate': '服务产品模板',
  'knowledge.catIndicator': '试验指标成果',
  'knowledge.statusSearchable': '已启用',
  'knowledge.statusPendingReview': '待审核',
  'knowledge.statusApproved': '已通过',
  'knowledge.statusRejected': '已退回',
  'knowledge.statusDisabled': '已下架',
  'knowledge.statusDeleted': '已下架',
  'knowledge.statusExpired': '已过期',
  'knowledge.statusQueued': '等待整理',
  'knowledge.statusParsing': '读取文档',
  'knowledge.statusChunking': '拆分段落',
  'knowledge.statusEmbedding': '建立检索索引',
  'knowledge.statusCompleted': '整理完成',
  'knowledge.statusFailed': '整理失败',
  'knowledge.emptyDocs': '还没有上传资料，点击右上角“上传资料”即可导入 Word、PDF 或文本文件。',
  'knowledge.selectDocHint': '请在左侧选择一份资料，查看详情、核对拆分内容或审核启用。',
  'knowledge.tabOverview': '资料详情',
  'knowledge.tabChunks': '拆分内容',
  'knowledge.tabRetrieve': '试搜验证',
  'knowledge.chunksCount': '段落',
  'knowledge.vectorsCount': '已入库',
  'knowledge.pipelineTitle': '资料整理详情',
  'knowledge.pipelineProgress': '整理进度',
  'knowledge.pipelineWarnings': '系统提醒',
  'knowledge.pipelineReprocess': '重新整理',
  'knowledge.pipelineReprocessing': '重新整理中…',
  'knowledge.chunkSizeLabel': '每段目标字数',
  'knowledge.chunkOverlapLabel': '段间重叠字数',
  'knowledge.reviewTitle': '审核备注',
  'knowledge.reviewCommentPlaceholder': '填写审核备注或退回原因（可选）',
  'knowledge.reviewApprove': '通过并启用',
  'knowledge.reviewReject': '退回',
  'knowledge.reviewLogsTitle': '操作记录',
  'knowledge.reviewLogsEmpty': '暂无操作记录。',
  'knowledge.actionDisable': '下架资料',
  'knowledge.actionSoftDelete': '下架资料',
  'knowledge.disableModalTitle': '确认下架这份资料？',
  'knowledge.disableModalDesc': '下架后，智能体将立即不再引用这份资料；原文件和历史记录仍会保留，后续需要时可以重新整理启用。',
  'knowledge.disableReasonPlaceholder': '填写下架原因（例如：资料已过期、已有新版规程）',
  'knowledge.disableConfirm': '确认下架',
  'knowledge.cancel': '取消',
  'knowledge.metaTitle': '基本信息与有效期',
  'knowledge.metaSourceOrg': '来源单位',
  'knowledge.metaValidFrom': '生效时间',
  'knowledge.metaValidTo': '过期时间',
  'knowledge.metaSave': '保存修改',
  'knowledge.metaSaving': '保存中…',
  'knowledge.metaSaved': '信息已保存',
  'knowledge.uploadModalTitle': '上传资料',
  'knowledge.uploadFileLabel': '选择文件（支持 Word / PDF / Markdown / 文本）',
  'knowledge.uploadFileHint': '上传后系统会自动读取并拆分内容，整理完成后核对无误点击“通过并启用”即可给智能体使用。',
  'knowledge.uploadTitleLabel': '资料标题',
  'knowledge.uploadCategoryLabel': '资料分类',
  'knowledge.uploadSourceOrgLabel': '来源单位',
  'knowledge.uploadGrowthLabel': '适用生育期（逗号分隔，可选）',
  'knowledge.uploadHazardLabel': '适用灾种（逗号分隔，可选）',
  'knowledge.uploadSubmit': '开始上传',
  'knowledge.uploadSubmitting': '上传中…',
  'knowledge.uploadFileRequired': '请先选择要上传的文件',
  'knowledge.uploadFileTooLarge': '文件大小不能超过 30 MB',
  'knowledge.chunksLevelChild': '按段落查看',
  'knowledge.chunksLevelParent': '按章节查看',
  'knowledge.chunksTypeTable': '表格',
  'knowledge.chunksTypeText': '正文',
  'knowledge.chunksTypeParent': '完整章节',
  'knowledge.chunksVectorReady': '可检索',
  'knowledge.chunksVectorCleared': '已下架',
  'knowledge.chunksEmpty': '当前资料暂无拆分内容。',
  'knowledge.chunksPageInfo': '第 {page} / {totalPages} 页 · 共 {total} 条',
  'knowledge.chunksPrev': '上一页',
  'knowledge.chunksNext': '下一页',
  'knowledge.chunksPageLabel': '第',
  'knowledge.retrieveTitle': '试搜验证（模拟智能体查资料）',
  'knowledge.retrievePlaceholder': '输入一个业务问题，看看智能体能否准确翻到刚启用的资料',
  'knowledge.retrieveAction': '试搜',
  'knowledge.retrieveRunning': '搜索中…',
  'knowledge.retrieveEmpty': '没有找到匹配的已启用资料。',
  'knowledge.retrieveSummary': '共找到 {returned} 条相关内容（耗时 {ms} ms）',
  'knowledge.retrieveShowParent': '查看完整章节',
  'knowledge.retrieveHideParent': '收起完整章节',
  'knowledge.retrieveParentLabel': '所在章节全文',
  'knowledge.retrieveRelatedCondition': '关联条件说明',
  'knowledge.retrieveRelatedTable': '关联参考表格',
  'knowledge.importedNoReprocess': '该资料为批量导入的文献提取稿，保留了已核对的父子片段关联，需通过文献导入流程更新，不支持重新切块整理',
  'knowledge.loadFailed': '无法加载资料列表',
  'knowledge.actionFailed': '操作失败，请稍后重试',
  'knowledge.stageDuration': '{ms} ms',
  'knowledge.stageChunkStats': '共 {parents} 个章节 / {children} 个段落',
  'knowledge.stageVectorStats': '已建立 {vectors} 条索引',
  'knowledge.retrieveTopK': '前 {k} 条',
  'knowledge.retrieveDenseScore': '语义 {score}',
  'knowledge.retrieveSparseScore': '关键词 {score}',
  'knowledge.retrieveFinalScore': '综合 {score}',
  'knowledge.filterQuickAll': '全部',
  'knowledge.filterQuickActive': '已启用',
  'knowledge.filterQuickPending': '待审核',
  'knowledge.filterQuickInactive': '已下架 / 过期',
  'knowledge.docParagraphSummary': '{category} · 共 {count} 段',
  'knowledge.uploadAdvancedToggle': '高级选项（标签与分段设置）',
  'knowledge.pipelineToggleShow': '查看整理详情与高级设置',
  'knowledge.pipelineToggleHide': '收起整理详情',
  'knowledge.retrieveMatchPct': '匹配度 {pct}%',
  'knowledge.actionApproveLog': '通过并启用',
  'knowledge.actionRejectLog': '退回',
  'knowledge.actionDisableLog': '下架资料',
  'knowledge.actionRestoreLog': '重新整理',
  'knowledge.actionPurgeLog': '过期清理',
  'knowledge.filterQuickDisabled': '已下架',
  'knowledge.filterQuickExpired': '已过期',
  'knowledge.tabIndexes': '索引版本',
  'knowledge.actionRestore': '恢复并重新整理',
  'knowledge.authoritativeBadge': '权威依据',
  'knowledge.validUntil': '有效期至',
  'knowledge.validityWindow': '适用产季',
  'knowledge.validityPermanent': '长期有效',
  'knowledge.duplicateNotice': '检测到重复文件内容（与 {id} 一致）',
  'knowledge.disabledInfo': '下架原因：{reason}',
  'knowledge.metaAuthorityNote': '权威说明',
  'knowledge.metaAuthoritative': '标记为权威依据',
  'knowledge.metaAreaScope': '适用区域（逗号分隔）',
  'knowledge.metaGrowthScope': '适用生育期（逗号分隔）',
  'knowledge.metaHazardType': '适用灾种（逗号分隔）',
  'knowledge.metaFileSize': '文件大小',
  'knowledge.metaCreatedBy': '上传人',
  'knowledge.metaIndexVersion': '索引版本',
  'knowledge.jobHistoryTitle': '历史整理记录',
  'knowledge.retrieveFilterStages': '限定生育期（逗号分隔）',
  'knowledge.retrieveFilterHazards': '限定灾种（逗号分隔）',
  'knowledge.retrieveFilterRegions': '限定区域（逗号分隔）',
  'knowledge.retrieveFilterIndexVersion': '指定索引版本（可选，如 v2）',
  'knowledge.indexTitle': '检索索引版本管理',
  'knowledge.indexActiveLabel': '当前生效版本',
  'knowledge.indexLoading': '正在加载索引版本…',
  'knowledge.indexEmpty': '暂无索引版本记录',
  'knowledge.indexRebuild': '全量重建新版本',
  'knowledge.indexRebuilding': '重建中…',
  'knowledge.indexTargetVersion': '目标版本号（如 v2）',
  'knowledge.indexNotes': '版本说明（可选）',
  'knowledge.indexVersionRequired': '请输入目标版本号',
  'knowledge.indexRebuildOk': '索引版本 {version} 重建完成（待灰度评测）',
  'knowledge.indexActivate': '切换生效',
  'knowledge.indexActivating': '切换中…',
  'knowledge.indexActivateOk': '已平滑切换生效索引为 {version}',
  'knowledge.indexRollback': '回退上一版本',
  'knowledge.indexRollbackOk': '已回退生效索引至 {version}',
  'knowledge.indexCanaryOpen': '灰度评测',
  'knowledge.indexCanaryRun': '执行评测',
  'knowledge.indexCanaryRunning': '评测中…',
  'knowledge.indexCanaryQueries': '评测问题列表（每行一条）',
  'knowledge.indexCanaryRequired': '请至少输入一条评测问题',
  'knowledge.indexCanarySummary': '基线 {baseline} · 命中率 {hitRate} · 平均耗时 {ms} ms',
  'knowledge.indexStatusActive': '生效中',
  'knowledge.indexStatusCanary': '待灰度',
  'knowledge.indexStatusBuilding': '构建中',
  'knowledge.indexStatusArchived': '已归档',
  'knowledge.indexStatusRolledBack': '已回退',
  'knowledge.indexStatusFailed': '失败',
  'knowledge.indexStats': '{vectors} 条向量 · {docs} 份资料',
  'knowledge.indexParent': '基线父版本：{version}',
  'knowledge.indexQuota': '推理配额：{details}',
  'workbench.showingPrevious': '当前显示上次成功获取的数据',
  'workbench.warningsLoading': '正在获取气象预警…',
  'workbench.warningsFailed': '气象预警更新失败',
  'workbench.warningsUpdatedAt': '最近获取：{time}',
  'workbench.refresh': '刷新数据',
  'workbench.exportCsv': '导出 CSV',
  'workbench.retry': '重试',
  'workbench.loading': '正在加载气象站点与地块目录…',
  'workbench.loadFailed': '无法连接农业气象服务加载站点和地块目录',
  'workbench.queryFailed': '气象数据请求失败，请检查业务服务后重试',
  'workbench.kpiOnline': '在线站点',
  'workbench.kpiOffline': '离线 / 无数据',
  'workbench.kpiAlerts': '异常预警站',
  'workbench.kpiPlots': '制种示范地块',
  'workbench.kpiSnapshot': '最新快照时刻',
  'workbench.searchStations': '搜索站点名称或编号',
  'workbench.searchPlots': '搜索地块、乡镇或企业',
  'workbench.filterAll': '全部',
  'workbench.filterOnline': '在线',
  'workbench.filterAlert': '告警',
  'workbench.filterOffline': '离线',
  'workbench.emptyStations': '没有符合条件的站点。',
  'workbench.emptyPlots': '没有符合条件的地块。',
  'workbench.windowLabel': '时段',
  'workbench.window24h': '近 24 小时',
  'workbench.window48h': '未来 48 小时',
  'workbench.window72h': '未来 72 小时',
  'workbench.window7d': '近 7 天',
  'workbench.forecast24h': '未来 24 小时',
  'workbench.forecast7d': '未来 7 天',
  'workbench.forecast10d': '未来 10 天',
  'workbench.layoutOverlay': '叠加对比',
  'workbench.layoutSplit': '分图展示',
  'workbench.compareHint': '请在左侧勾选至少 2 个在线站点，在同一时间轴和单位下进行对比。',
  'workbench.compareSelected': '已选站点',
  'workbench.statsMax': '时段最高值',
  'workbench.statsMin': '时段最低值',
  'workbench.statsRainSum': '时段累计降水',
  'workbench.statsCompleteness': '有效样本完整度',
  'workbench.statsComplete': '完整',
  'workbench.statsIncomplete': '存在缺测或异常',
  'workbench.growthStage': '当前生育期',
  'workbench.forecastRun': '预报批次',
  'workbench.validRange': '有效时段',
  'workbench.riskAuto': '按生育期自动匹配',
  'workbench.riskHeat': '高温热害',
  'workbench.riskCold': '低温冷害',
  'workbench.riskWindRain': '风雨倒伏',
  'workbench.riskPlannedRain': '连阴雨',
  'workbench.riskPlannedHeavyRain': '暴雨',
  'workbench.riskPlannedDrought': '干旱',
  'workbench.riskPlannedTag': '待接入规则',
  'workbench.riskLevelHigh': '高风险',
  'workbench.riskLevelModerate': '中风险',
  'workbench.riskLevelLow': '低风险',
  'workbench.riskRunAction': '重新研判',
  'workbench.riskAssessing': '研判中…',
  'workbench.riskRuleIds': '命中规则',
  'workbench.riskAuthority': '规则属性',
  'workbench.riskDuration': '持续时长',
  'workbench.riskWindow': '触发时段',
  'workbench.matchedValue': '命中值',
  'workbench.windowMetrics': '时段要素概览',
  'workbench.riskHoursUnit': '小时',
  'workbench.riskEvidence': '可追溯依据',
  'workbench.riskChartTitle': '同源预报曲线与规则阈值',
  'workbench.riskTraceId': '追溯编号',
  'workbench.riskThresholdHeading': '触发阈值条件',
  'workbench.handoffReport': '带结果去对话生成专报',
  'workbench.handoffPrompt': '请基于已完成的确定性研判结果，为地块 {plot} 生成农业气象服务专报初稿（forecast_run_id={run}，growth_record_id={stage}，hours={hours}，trace_id={trace}），严格保留服务端风险结论、数据来源和人工审核标识。',
  'workbench.realData': '实测业务数据',
  'workbench.datasetVersion': '数据版本',
  'workbench.noReadings': '该时段内暂无有效数据。',
  'workbench.csvTime': '时间',
  'workbench.csvStation': '站点',
  'workbench.csvQuality': '质量标记',
  'workbench.csvStatus': '状态',
  'workbench.csvLeadHours': '预报时效(h)',
  'workbench.warningsTitle': '官方气象灾害预警信号',
  'workbench.warningsShort': '气象预警',
  'workbench.warningPanelCount': '{count} 条生效',
  'workbench.warningOfficial': '官方预警',
  'workbench.warningDemo': '演示样例',
  'workbench.warningAnalyze': 'AI 研判',
  'workbench.warningAnalyzing': '发送中…',
  'workbench.warningAnalyzeFailed': '发送失败，请重试',
  'workbench.warningAnalyzePrompt': '请结合青铜峡制种玉米当前农事与生育期，研判以下气象预警的影响并给出田间防范建议：\n{details}',
  'workbench.warningExpand': '展开全文',
  'workbench.warningCollapse': '收起',
  'workbench.warningSeverityRed': '红色',
  'workbench.warningSeverityOrange': '橙色',
  'workbench.warningSeverityYellow': '黄色',
  'workbench.warningSeverityBlue': '蓝色',
  'workbench.panelToggle': '数据面板',
  'workbench.monitorToggle': '今日实况',
  'workbench.monitorTitle': '今日实况',
  'workbench.monitorClose': '收起今日实况栏',
  'workbench.monitorResize': '调整今日实况栏宽度',
  'workbench.monitorWarningsHeading': '官方气象预警',
  'workbench.monitorNoWarnings': '当前无生效官方气象预警',
  'workbench.monitorShowAllWarnings': '展开全部 {count} 条',
  'workbench.monitorCollapseWarnings': '收起至前 {count} 条',
  'workbench.monitorStationsHeading': '站点实况',
  'workbench.monitorStationCount': '{online}/{total} 站在线',
  'workbench.monitorColStation': '站点',
  'workbench.monitorColTemp': '气温℃',
  'workbench.monitorColHumidity': '湿度%',
  'workbench.monitorColWind': '风速m/s',
  'workbench.monitorColPrecip': '降水mm',
  'workbench.monitorOpenChart': '查看该站曲线',
  'workbench.hazardRoadIcing': '道路结冰',
  'workbench.hazardHeat': '高温',
  'workbench.hazardGale': '大风',
  'workbench.hazardColdWave': '寒潮',
  'workbench.hazardFrost': '霜冻',
  'workbench.hazardRainstorm': '暴雨',
  'workbench.hazardThunderstorm': '雷电',
  'workbench.hazardHail': '冰雹',
  'workbench.hazardFog': '大雾',
  'workbench.hazardHaze': '霾',
  'workbench.hazardSandstorm': '沙尘暴',
  'workbench.hazardBlizzard': '暴雪',
  'workbench.hazardDrought': '干旱',
  'workbench.hazardLowTemp': '低温',
  'workbench.closeWarnings': '关闭预警',
  'workbench.forecastSourceLabel': '数据源',
  'workbench.forecastSourceGrid': '本地网格预报',
  'workbench.forecastSourceMock': '演示场景预报',
  'workbench.forecastStep': '步长',
  'workbench.productRuns': '各要素起报',
  'workbench.precipitationProduct': '降水累计时段',
  'workbench.missingProducts': '缺少批次',
  'workbench.windowCustom': '自定义时段',
  'workbench.customStart': '开始',
  'workbench.customEnd': '结束',
  'workbench.applyCustomRange': '查询',
  'workbench.freshnessDelayed': '数据延迟',
  'workbench.freshnessExpired': '数据已过期',
  'workbench.stationRelationPending': '代表站待确认',
  'workbench.stationRelationConfirmed': '代表站已确认',
  'workbench.stationRelationConfirmAction': '确认代表站',
  'workbench.unassignedTown': '未分配乡镇',
  'workbench.forecastThresholdNote': '虚线为当前生效规则中适用本地块生育期的参考阈值，非触发告警',
  'situation.warnings': '生效预警',
  'situation.highRiskBases': '高风险基地',
  'situation.pendingReview': '待审提醒',
  'situation.liveStations': '在线自动站',
  'layer.controls': '图层控制',
  'layer.stations': '自动站实况',
  'layer.parcels': '制种基地',
  'layer.grid': '预报网格',
  'layer.observationGrid': '逐小时实况网格',
  'grid.observationUnavailable': '该时刻暂无实况网格或加载失败',
  'grid.forecastUnavailable': '暂无当前时间之后的预报数据',
  'layer.gridTem': '气温',
  'layer.gridTemMax': '最高温(12h)',
  'layer.gridTemMin': '最低温(12h)',
  'layer.gridPre': '降水(3h)',
  'layer.gridPre12': '降水(12h)',
  'layer.gridWin': '风速',
  'layer.gridRhu': '相对湿度',
  'layer.gridVis': '能见度',
  'layer.gridValues': '网格数值',
  'layer.windField': '风流场',
  'layer.clipNingxia': '宁夏全区',
  'layer.clipWuzhong': '吴忠市',
  'layer.wuzhongBoundary': '吴忠市边界',
  'layer.ningxiaBoundary': '宁夏边界',
  'layer.risk': '灾害风险',
  'layer.riskHigh': '高风险',
  'layer.riskModerate': '中风险',
  'layer.riskLow': '低/无风险',
  'layer.riskPending': '待补数',
  'layer.warnings': '官方预警',
  'warnings.title': '官方气象预警',
  'warnings.empty': '当前无生效的官方气象预警。',
  'warnings.official': '官方信号',
  'warnings.demo': '模拟演示',
  'grid.obsHint': '预报网格仅在预报时段叠加显示',
  'grid.resetFilter': '全部',
  'timeline.label': '统一时空时间轴',
  'timeline.previous': '上一个时次',
  'timeline.next': '下一个时次',
  'timeline.play': '播放',
  'timeline.pause': '暂停',
  'timeline.observation': '实况',
  'timeline.forecast': '预报',
  'timeline.empty': '暂无时间轴节点',
  'card.riskTitle': '农业气象灾害风险研判',
  'card.mapTitle': '规范气象专题图',
  'card.loadingImage': '正在通过服务端鉴权加载高清图…',
  'card.imageError': '专题图预览加载失败',
  'card.downloadPng': '下载 PNG',
  'card.switchEnterprise': '切换企业群风格',
  'card.switchOfficial': '切换正式专报风格',
  'card.draftWithMap': '带此图生成专报草稿',
  'card.draftWithMapPrompt': '请基于专题图 {artifactId} 生成农业气象专报草稿。调用 generate_service_product_draft 时将该编号传入 map_artifact_ids，沿用专题图所关联的评估和覆盖范围。',
  'card.conflictBadge': '多规则冲突',
  'card.missingDataBadge': '关键要素缺测待核',
  'card.viewAnchor': '核查知识原文',
  'card.anchorTitle': '已二次鉴权的知识原文锚点',
  'card.anchorVerified': '二次鉴权通过',
  'card.anchorLoading': '正在校验原文访问权限…',
  'card.anchorFailed': '原文锚点核查失败或无权限',
  'card.escalateManual': '转人工专家复核',
  'card.escalatedReceipt': '已生成人工工单',
  'card.feedbackHelpful': '准确有用',
  'card.feedbackInaccurate': '反馈偏差',
  'card.feedbackDone': '反馈已记录',
  'products.navTitle': '服务产品管理',
  'products.pageTitle': '服务产品管理',
  'products.pageSubtitle': '阶段分析与生产总结、材料生成、审签发布、历史档案和服务统计。',
  'products.filterStatus': '按状态筛选',
  'products.versionNumber': '第 {number} 版',
  'products.statusAll': '全部状态',
  'products.statusDraft': '草稿',
  'products.statusPending': '待审核',
  'products.statusReturned': '已退回',
  'products.statusApproved': '已签发',
  'products.statusPublished': '已发布',
  'products.statusVoided': '已作废',
  'products.empty': '暂无服务产品记录。',
  'products.selectHint': '请选择左侧服务产品查看详情。',
  'products.colFacts': '研判依据与附图',
  'products.colKnowledge': '知识原文',
  'products.colContent': '产品正文',
  'products.noCitations': '暂无挂载的知识原文引用。',
  'products.diffTitle': '修订对照',
  'products.commentPlaceholder': '请输入审核意见、退回说明或作废原因…',
  'products.saveDraft': '保存人工编辑',
  'products.submitReview': '提交审核',
  'products.returnDraft': '退回修改',
  'products.approve': '人工签发冻结',
  'products.publish': '正式发布',
  'products.void': '更正作废',
  'products.exportDocx': '下载 Word',
  'products.exportPdf': '下载 PDF',
  'products.loadFailed': '加载服务产品列表失败',
  'products.actionFailed': '产品流转操作失败',
  'delivery.openProduct': '打开产品审核台',
  'card.draftWithRisk': '基于此次研判生成专报草稿',
  'card.draftWithRiskPrompt': '请基于已保存的评估 {assessmentId} 生成农业气象专报草稿。调用 generate_service_product_draft 时传入这一评估编号 assessment_id，沿用已保存的研判事实和依据。',
  'card.draftFailed': '草稿请求发送失败，请重试',
  'products.loading': '正在加载服务产品…',
  'products.loadingDetail': '正在加载产品详情…',
  'products.detailFailed': '加载该产品失败，请刷新重试',
  'products.mapFailed': '附图加载失败',
  'products.mapCaption': '专题图 {id}',
  'products.unknown': '未记录',
  'products.noFacts': '此版本未保存研判依据。',
  'products.factUnavailable': '此版本关联评估 {id}，草稿未保存研判明细。',
  'products.factOutcome': '评估 {id} 的结论为{outcome}。',
  'products.factPlot': '研判对象为地块 {plot}。',
  'products.factMaxTemp': '记录的最高气温为 {value} °C。',
  'products.factWindow': '本次研判覆盖 {start} 至 {end}。',
  'products.factStage': '当前生育期为 {stage}。',
  'products.factRun': '预报依据来自批次 {run}。',
  'products.factMissing': '资料缺测项为 {fields}。',
  'products.factConflict': '规则结果存在冲突，需要人工核对。',
  'products.factDemo': '该研判采用未经审定的演示阈值。',
  'products.factUnassessed': '地块 {plots} 尚未完成评估。',
  'products.riskCritical': '极高风险',
  'products.riskNone': '无明显风险',
  'products.riskConfirmed': '人工复核已确认原计算结论。',
  'products.riskOverridden': '人工复核将结论调整为{level}。',
  'products.riskRejected': '人工复核已驳回原计算结论。',
  'products.saveBeforeReview': '请保存正文修改后再提交审核',
  'products.beforeEdit': '原稿',
  'products.afterEdit': '定稿',
  'gov.tabKnowledge': '知识规程',
  'gov.tabArchive': '制种档案与生育期 Excel',
  'gov.tabRules': '六类规则启停与回放',
  'gov.tabTemplates': '五类模板配置',
  'gov.excelTemplate': '下载 Excel 模板',
  'gov.excelExport': '批量导出 Excel',
  'gov.excelImport': '上传 Excel 批量导入',
  'gov.importOk': '批量导入成功（地块/生育期）',
  'gov.importBlocked': '批量导入校验未通过，已阻断入库',
  'gov.loadFailed': '加载治理中心数据失败',
  'gov.colPlot': '制种地块',
  'gov.colVariety': '品种',
  'gov.colParents': '父母本与行比',
  'gov.colSowing': '播期',
  'gov.colStage': '当前生育期',
  'gov.ruleEnable': '启用规则',
  'gov.ruleDisable': '停用规则',
  'gov.ruleReplay': '回放',
  'gov.replayResult': '回放结果',
  'gov.tplRequired': '必填变量',
  'gov.paramDemonstration': '模拟演示阈值 · 未经业务核验',
  'gov.paramVerified': '阈值已核验',
  'gov.applicableStages': '适用生育期',
  'gov.viewThresholds': '查看阈值 DSL',
  'gov.replaySource': '回放数据源（真实历史序列）',
  'gov.loadSequence': '加载真实序列',
  'gov.sequenceRows': '序列行数',
  'gov.sequenceRange': '时间范围',
  'gov.editSequence': '编辑序列（JSON）',
  'gov.replayNeedsSequence': '请先加载真实序列',
  'gov.sequenceInvalid': '序列 JSON 解析失败',
  'gov.replayStatusTriggered': '已触发',
  'gov.replayStatusNotTriggered': '未触发',
  'gov.replayStatusInsufficient': '数据不足',
  'gov.actionFailed': '操作失败',
  'gov.stationLabel': '站点',
  'gov.ruleVersion': '版本',
  'gov.editRule': '编辑阈值',
  'gov.editConditions': '阈值 DSL（JSON）',
  'gov.paramStatus': '参数状态',
  'gov.riskLevel': '风险等级',
  'gov.compareReplay': '试回放对比',
  'gov.saveRule': '保存',
  'gov.cancelEdit': '取消',
  'gov.beforeEdit': '改前',
  'gov.afterEdit': '改后',
  'gov.conditionsInvalid': '阈值 DSL 需为 JSON 对象',
  'gov.saveFailed': '保存失败',
  'gov.paramDemoOption': '模拟演示阈值',
  'gov.paramVerifiedOption': '已核验阈值',
  'gov.ruleFilterHazardAll': '全部灾种',
  'gov.ruleFilterStatusAll': '全部状态',
  'gov.ruleFilterEnabled': '已启用',
  'gov.ruleFilterDisabled': '已停用',
  'gov.ruleEmpty': '当前筛选条件下暂无规则',
  'gov.hazardHeatStress': '高温热害',
  'gov.hazardContinuousRain': '连阴雨',
  'gov.hazardHighWind': '大风',
  'gov.hazardHeavyRain': '暴雨',
  'gov.hazardDrought': '干旱',
  'gov.hazardEarlyFrost': '早霜',
  'gov.hazardLowTemperature': '低温冷害/冻害',
  'gov.hazardWindRainLodging': '风雨倒伏',
  'gov.ruleLifecycleActive': '生效中',
  'gov.ruleLifecyclePending': '待审核',
  'gov.ruleLifecycleDisabled': '已停用',
  'gov.ruleLifecycleDeprecated': '旧演示已归档',
  'gov.ruleSupersedes': '替代版本 {id}',
  'gov.ruleActivatedMeta': '审核生效：{actor} · {time}',
  'gov.ruleChangeReason': '变更原因：{reason}',
  'gov.ruleSourceRef': '原文出处',
  'gov.ruleAssumptions': '待核定工程假设',
  'gov.ruleAdvisory': '条件式提示',
  'gov.ruleNewVersionLabel': '新版本号（留空自动递增）',
  'gov.ruleChangeReasonLabel': '变更说明（可选）',
  'gov.ruleVersionEditHint': '保存将创建待审新版本，旧版在审核生效前继续执行',
  'gov.ruleSaveAsNewVersion': '保存为待审新版',
  'gov.ruleVersionCreated': '已创建待审版本 {id}，旧版继续执行',
  'gov.ruleActivate': '审核生效',
  'gov.ruleActivateTitle': '审核生效规则版本',
  'gov.ruleActivateHint': '生效 {id} 将在同一事务中停用同规则原生效版本，并写入知识发布与审计日志',
  'gov.ruleActivateReasonLabel': '审核与变更原因',
  'gov.ruleActivateReasonPlaceholder': '请填写审核结论或阈值核定依据',
  'gov.ruleActivateReasonRequired': '请填写审核与变更原因',
  'gov.ruleActivateConfirm': '确认生效',
  'gov.ruleActivatedNotice': '已审核生效 {id}（审计号 {auditId}）',
  'gov.ruleCreatedPendingHint': '新建规则默认处于待审核且停用状态，需经审核生效后启用',
  'gov.ruleAdd': '新增规则',
  'gov.ruleCreateTitle': '新增灾害规则',
  'gov.ruleCreated': '已新增规则 {id}',
  'gov.ruleSaved': '已保存规则 {id}',
  'gov.ruleNameRequired': '请填写规则名称',
  'gov.ruleNameLabel': '规则名称',
  'gov.ruleIdOptional': '规则 ID（可选）',
  'gov.ruleHazardLabel': '灾种',
  'gov.rulePriority': '优先级 {priority}',
  'gov.rulePriorityLabel': '优先级',
  'gov.ruleRecommendations': '建议动作：{codes}',
  'gov.ruleRecommendationsLabel': '建议动作编码（逗号分隔）',
  'gov.ruleReviewStatus': '审核：{status}',
  'gov.ruleThresholdSource': '依据：{source}',
  'gov.dslModeType': '条件类型',
  'gov.dslTypeConsecutiveHours': '连续小时达标',
  'gov.dslTypeWindowMax': '时间窗最大值',
  'gov.dslTypeWindowMin': '时间窗最小值',
  'gov.dslTypeWindowSum': '时间窗累计值',
  'gov.dslTypeWindowMean': '时间窗均值',
  'gov.dslTypeConsecutiveDays': '连续天数达标',
  'gov.dslFieldLabel': '监测字段',
  'gov.dslOperatorLabel': '比较符号',
  'gov.dslValueLabel': '阈值数值',
  'gov.dslMinHoursLabel': '最短持续小时',
  'gov.dslMaxGapHoursLabel': '允许中断小时',
  'gov.dslWindowHoursLabel': '时间窗小时数（可选）',
  'gov.dslAggLabel': '日内聚合方式',
  'gov.dslAggSum': '累计',
  'gov.dslAggMax': '最大值',
  'gov.dslAggMin': '最小值',
  'gov.dslAggMean': '均值',
  'gov.dslMinDaysLabel': '最短持续天数',
  'gov.dslMinHoursPerDayLabel': '每日最少样本小时',
  'gov.dslCompositeHint': '当前为组合或多子句规则，请在下方直接编辑 JSON',
  'gov.dslTypeSameHourAll': '同一小时全部满足',
  'gov.dslTypeAllOf': '同时满足',
  'gov.dslTypeAnyOf': '满足任一',
  'gov.dslAddCondition': '添加条件',
  'gov.dslRemoveCondition': '移除条件',
  'gov.dslAdvancedJson': '高级：原始条件 JSON',
  'workbench.meanHumidity': '平均相对湿度',
  'gov.dslMinCoverageHoursLabel': '每日最少覆盖小时（可选）',
  'workbench.missingElements': '缺测要素',
  'workbench.peakWind': '最大风速',
  'workbench.peakRain': '最大小时降水',
  'workbench.totalRain': '累计降水',
  'workbench.meanMoisture': '平均土壤墒情',
  'workbench.lowTemperature': '最低气温',
  'workbench.highTemperature': '最高气温',
  'workbench.stageMissing': '暂无生育期记录',
  'workbench.riskPendingData': '关键数据待补齐',
  'workbench.noRiskTriggered': '未触发风险规则',
  'workbench.actionHeat': '核对田间降温与灌溉措施，再形成建议',
  'workbench.actionRain': '核对排水与防渍措施，再形成建议',
  'workbench.actionWind': '核对防倒伏措施，再形成建议',
  'workbench.actionDrought': '核对土壤墒情与灌溉安排，再形成建议',
  'workbench.actionFrost': '核对防霜措施，再形成建议',
  'workbench.actionReview': '核对田间情况并形成建议',
  'workbench.riskConflict': '多条风险规则同时触发，请综合复核',
  'workbench.riskBasis': '研判依据与溯源',
  'workbench.assessmentId': '研判编号',
  'workbench.sixRiskHandoffPrompt': '请基于地块 {plot} 已保存的六类灾害研判 {assessment} 生成农业气象服务专报初稿（forecast_run_id={run}，growth_record_id={stage}，hours={hours}，trace_id={trace}），保留风险结论、数据来源与人工审核标识。',
  'archive.pageTitle': '制种档案',
  'archive.pageSubtitle': '按地块核对生育期与代表站',
  'archive.navTitle': '制种档案',
  'archive.onlyPending': '仅看待确认地块',
  'archive.stationPending': '代表站待确认',
  'archive.stationMissing': '尚未配置代表站',
  'archive.stageMissing': '缺少当前生育期记录',
  'archive.viewRisk': '查看风险研判',
  'archive.searchStation': '按站名或站号搜索',
  'archive.stationUnselected': '请选择代表站',
  'archive.unknownStation': '历史代表站（{id}）',
  'gov.replaySourceSummary': '{station} · {start}–{end} · 共 {total} 条，有效 {valid} 条，缺测 {missing} 条',
  'gov.sequenceLoading': '正在加载观测数据…',
  'gov.sequenceTime': '时间',
  'gov.sequenceQuality': '质量标记',
  'gov.opAtLeast': '达到或超过',
  'gov.opAbove': '高于',
  'gov.opAtMost': '不高于',
  'gov.opBelow': '低于',
  'sourcePanel.title': '知识原文',
  'sourcePanel.empty': '点击对话中的知识引用编号，可在此查看对应原文。',
  'sourcePanel.openCitationTitle': '点击在侧边栏查看知识库原文（{id}）',
  'sourcePanel.sourceOrg': '来源机构',
  'sourcePanel.sectionPath': '所属章节',
  'sourcePanel.chunkId': '切块编号',
  'sourcePanel.authoritative': '权威资料',
  'sourcePanel.unverified': '演示资料',
  'sourcePanel.recent': '最近查看',
  'gov.opEqual': '等于',
  'gov.joinAll': '，且',
  'gov.joinAny': '，或',
  'gov.summaryHours': '，连续至少 {hours} 小时',
  'gov.summaryDays': '，连续至少 {days} 天',
  'gov.summaryWindow': '{hours} 小时内',
  'gov.fieldTemperatureC': '气温 (°C)',
  'gov.fieldTemperatureMaxC': '日最高温 (°C)',
  'gov.fieldTemperatureMinC': '日最低温 (°C)',
  'gov.fieldRelativeHumidityPct': '相对湿度 (%)',
  'gov.fieldWindSpeedMs': '风速 (m/s)',
  'gov.fieldPrecipitationMm': '降水量 (mm)',
  'gov.fieldSoilMoisturePct': '土壤墒情 (%)',
  'gov.fieldSunshineHours': '日照时数 (h)',
  'gov.customRangeInvalid': '请选择有效的起止时间，且结束时间晚于开始时间',
  'gov.addPlot': '新增地块',
  'gov.editPlot': '编辑',
  'gov.manageStages': '生育期排期',
  'gov.queryDateLabel': '查询日期',
  'gov.searchPlotsPlaceholder': '搜索地块、乡镇、品种、企业或站点',
  'gov.archiveLoading': '正在加载制种档案…',
  'gov.archiveEmpty': '暂无符合条件的制种地块档案',
  'gov.colArea': '面积(亩)',
  'gov.colStation': '代表站',
  'gov.colHarvest': '预计收获',
  'gov.colActions': '操作',
  'gov.stageCountBadge': '{count} 个阶段',
  'gov.plotSaved': '地块档案已保存',
  'gov.plotModalCreateTitle': '新增制种地块',
  'gov.plotModalEditTitle': '编辑制种地块',
  'gov.plotIdLabel': '地块编号',
  'gov.plotNameLabel': '地块名称',
  'gov.townLabel': '乡镇',
  'gov.villageLabel': '村组',
  'gov.areaMuLabel': '面积（亩）',
  'gov.varietyLabel': '制种品种',
  'gov.enterpriseLabel': '制种企业',
  'gov.sowingDateLabel': '播期',
  'gov.harvestDateLabel': '预计收获期',
  'gov.primaryStationLabel': '代表气象站编号',
  'gov.sowingRatioLabel': '父母本行比',
  'gov.femaleParentLabel': '母本',
  'gov.maleParentLabel': '父本',
  'gov.plotIdRequired': '请填写地块编号和地块名称',
  'gov.plotAreaInvalid': '面积须为非负数字',
  'gov.plotHarvestBeforeSowing': '预计收获期不能早于播期',
  'gov.stagesPanelTitle': '生育期排期 — {plot}',
  'gov.addStage': '新增生育期',
  'gov.editStage': '编辑',
  'gov.stagesLoading': '正在加载生育期排期…',
  'gov.stagesEmpty': '该地块暂未录入生育期排期',
  'gov.stageCodeLabel': '生育期代码',
  'gov.stageNameLabel': '生育期名称',
  'gov.stageStartLabel': '开始日期',
  'gov.stageEndLabel': '结束日期',
  'gov.stageSourceLabel': '数据来源',
  'gov.stageReasonLabel': '修订原因',
  'gov.stageSaved': '生育期排期已保存',
  'gov.stageRequiredError': '请完整填写生育期代码、名称和起止日期',
  'gov.stageDateOrderError': '结束日期不能早于开始日期',
  'gov.stageCustomCode': '自定义阶段',
  'gov.stageSowing': '播种期',
  'gov.stageEmergence': '出苗期',
  'gov.stageBooting': '大喇叭口期',
  'gov.stageSeedling': '苗期',
  'gov.stageJointing': '拔节期',
  'gov.stageTasseling': '抽雄吐丝期',
  'gov.stagePollination': '散粉授粉期',
  'gov.stageFilling': '灌浆期',
  'gov.stageMaturity': '成熟期',
  'gov.sourceManualConfirmed': '人工核定',
  'gov.sourceFieldSurvey': '田间调查',
  'gov.sourceEstimated': '播期推算',
  'gov.revisionsTitle': '生育期修订留痕',
  'gov.revisionsEmpty': '暂无生育期修订记录',
  'gov.revActionCreate': '新增',
  'gov.revActionUpdate': '修订',
  'growth.archive': '地块区间',
  'growth.inherit': '当前沿用通用规则。保存后该组合将独立计算。',
  'growth.incomplete': '仅看资料待补',
  'growth.plotLevel': '地块级',
  'growth.remaining': '剩余天数',
  'growth.export': '导出统计表',
  'growth.chart': '导出图表',
  'growth.missingCount': '资料待补地块',
  'growth.sownArea': '已播面积（亩）',
  'growth.scope': '当前筛选',
  'growth.reportScope': '报送数据按整镇统计，平台数据随筛选变化。',
  'growth.originAuto': '人工录入',
  'growth.season': '生产季',
  'growth.stageBasis': '判定依据',
  'growth.askTown': '总结乡镇态势',
  'growth.askTransition': '起草提醒',
  'growth.townPrompt': '请依据所附日期和范围总结生育态势，分开说明平台统计与整镇报送，注明模拟和缺测情况。',
  'growth.transitionPrompt': '请按所附地块的下一阶段和预计日期起草提醒，注明模拟或预计依据，不要编造天气风险。',
  'growth.parent': '亲本',
  'growth.overview': '生育期总览',
  'growth.flower': '花期诊断',
  'growth.female': '母本',
  'growth.male': '父本',
  'growth.town': '乡镇',
  'growth.towns': '乡镇态势',
  'growth.all': '全市',
  'growth.enterprise': '全部企业',
  'growth.variety': '全部组合',
  'growth.only': '仅看 5 天内转换',
  'growth.realData': '正式数据',
  'growth.monthDayFormat': '月-日',
  'growth.sortMatch': '时间匹配情况优先',
  'growth.matchOnly': '时间匹配不代表授粉成功；气象灾害请到灾害监测评估核查',
  'growth.statisticsSource': '气象资料来源',
  'growth.statsPermission': '无气象读取权限，生育进度仍可查看',
  'growth.statsUnavailable': '日值资料读取失败，请刷新重试',
  'growth.statsMismatch': '正式地块不使用模拟气象资料',
  'growth.openDisaster': '查看灾害评估',
  'growth.disasterPending': '灾害评估页面待接入，当前仅展示传入的生育期信息',
  'growth.handoffContext': '地块 {plot} · 阶段 {stage} · {start} 至 {end}',
  'growth.reminderHint': '转期前5天进入待办，保留至转换日；日期或依据更正后重新核对，不对外发送',
  'growth.play': '播放',
  'growth.pause': '暂停',
  'growth.today': '今天',
  'growth.demo': '模拟季示例',
  'growth.mock': '模拟数据',
  'growth.forecast': '日历预计',
  'growth.obs': '田间观测',
  'growth.list': '地块清单',
  'growth.reminders': '转换提醒',
  'growth.next': '下一阶段',
  'growth.done': '已处理',
  'growth.handle': '标记处理',
  'growth.undo': '撤回处理',
  'growth.missing': '缺观测',
  'growth.pending': '待核定',
  'growth.good': '花期时间匹配良好',
  'growth.risk': '花期时间不匹配',
  'growth.unknown': '阶段待定',
  'growth.not_sown': '未播种',
  'growth.sowing_unconfirmed': '播种尚未确认',
  'growth.harvested': '已收获',
  'growth.fallow': '休耕',
  'growth.back': '返回清单',
  'growth.summary': '生育概况',
  'growth.records': '发育记录',
  'growth.risks': '关联风险',
  'growth.weather': '查看气象预报',
  'growth.riskHelp': '花期错期与天气风险分别判定。请到气象监测核对地块预报和风险。',
  'growth.plot': '地块',
  'growth.mu': '亩',
  'growth.count': '地块数',
  'growth.area': '面积（亩）',
  'growth.progress': '平台已播面积占比',
  'growth.official': '报送进度',
  'growth.breakdown': '阶段面积构成（亩）',
  'growth.report': '录入乡镇报表',
  'growth.planned': '计划面积（亩）',
  'growth.sown': '累计已播（亩）',
  'growth.origin': '来源',
  'growth.note': '备注',
  'growth.reason': '更正原因（必填）',
  'growth.confirmReason': '核定依据',
  'growth.confirm': '人工核定',
  'growth.seen': '所处阶段',
  'growth.onset': '进入起期',
  'growth.percent': '达到比例（%）',
  'growth.flower_start': '花期开始',
  'growth.flower_end': '花期结束',
  'growth.stage': '阶段',
  'growth.mode': '观测类型',
  'growth.save': '保存',
  'growth.saved': '已保存',
  'growth.refresh': '刷新',
  'growth.loading': '正在读取生育期数据…',
  'growth.empty': '当前范围暂无记录',
  'growth.history': '修订历史',
  'growth.import': '导入 Excel',
  'growth.template': '下载模板',
  'growth.badFile': '请选择小于 6 MB 的 xlsx 文件',
  'growth.date': '生产日期',
  'growth.mapError': '地块地图不可用，可使用下方清单',
  'growth.pollen': '父本散粉',
  'growth.silk': '母本吐丝',
  'growth.overlap': '重叠天数（含首尾）',
  'growth.delta': '始期差（吐丝减散粉，天）',
  'growth.advice': '规则建议',
  'growth.evidence': '实线为实测，虚线为预计。核定前请核对起止依据。',
  'growth.rules': '生育期日历',
  'growth.ruleHelp': '演示参数，按播种日起算各阶段天数。散粉、吐丝偏移从花期首日算起。阈值留空时不生成建议，修改后需重新核定。',
  'growth.male_delay': '父本相对母本播期偏移（天）',
  'growth.pollenOffset': '散粉偏移（天）',
  'growth.silkOffset': '吐丝偏移（天）',
  'growth.window': '花窗持续天数',
  'growth.minimum': '建议相遇良好的最少重叠天数',
  'growth.quick': '解读父母本花期',
  'growth.prompt': '请根据所选地块和生产日期，区分实测与日历预计，解释父本散粉、母本吐丝及重叠天数。资料不足时列出待补项，不代替人工核定。',
  'growth.draft': '起草转换提醒',
  'growth.draftPrompt': '请根据所选地块和日期，核实父母本下一阶段和预计进入日，起草种植户提醒。缺失日期请标明待补。',
  'growth.version': '版本',
  'growth.adjust': '更正',
  'growth.confirmLabel': '核定结论',
  'growth.pendingData': '待补',
  'growth.readOnly': '仅查看',
  'growth.legend': '图例',
  'growth.nonseason': '非种植季',
  'growth.filters': '筛选',
  'growth.clearFilters': '清空',
  'growth.dataActions': '数据',
  'growth.kpiInField': '在田面积',
  'growth.kpiDominant': '主导阶段',
  'growth.kpiImminent': '5天内转换',
  'growth.kpiIncomplete': '资料待补',
  'growth.daysUnit': '天',
  'growth.daysLater': '天后',
  'growth.plotsUnit': '块',
  'growth.sownLabel': '播期',
  'growth.overlapWindow': '相遇窗',
  'growth.overlapShort': '花期重叠',
  'growth.deltaShort': '始期差',
  'growth.silkMinusPollen': '吐丝减散粉',
  'growth.noIntervals': '暂无生育期区间',
  'growth.status': '时间匹配',
  'growth.currentDay': '查看日',
  'growth.platformSown': '平台',
  'growth.officialSown': '报送',
  'growth.sowingCompare': '播种进度',
  'growth.stageMix': '阶段面积构成',
  'growth.editNotice': '更正中',
  'growth.newObservation': '录入观测',
  'growth.cancel': '收起',
  'growth.overlapShortUnit': '重叠',
  'growth.stageStats': '阶段气象统计',
  'growth.stageMatch': '当日气象匹配',
  'growth.overlapWeather': '相遇期气象诊断',
  'growth.wxActual': '实况',
  'growth.wxForecast': '预报',
  'growth.wxrisk': '已达阈值',
  'growth.wxwatch': '接近阈值',
  'growth.wxunknown': '待核实',
  'growth.wxclear': '未达阈值',
  'growth.wxMissing': '暂无可用的阶段气象资料',
  'growth.wxBasis': '统计截至所选日的站点日值：活动积温累加日均温≥10℃的日均温，高温日按最高温≥35℃计；缺测不补零，仅显示已有资料小计，不作灾害判断或常年对比',
  'growth.wxCoverage': '有记录／应有天数',
  'growth.wxHeat': '≥10℃ 活动积温 (℃·d)',
  'growth.wxRain': '降水量 (mm)',
  'growth.wxHot': '≥35℃ 日数',
  'growth.wxDates': '统计时段',
  'growth.wxStart': '观测起期',
  'growth.wxArchive': '档案或预计',
  'growth.wxScope': '按当前筛选和亲本逐地块列示，组合可在地图筛选中选择。',
  'growth.wxTown': '生育期资料情况',
  'growth.wxSow': '未播地块',
  'growth.wxSowRisk': '建议暂缓并核查',
  'growth.wxSowOk': '已配置指标适宜',
  'growth.wxArea': '达阈值面积',
  'growth.wxDraft': '转期提醒草稿',
  'growth.wxLimits': '计算阈值（留空的指标仅展示数据）',
  'growth.limit_heat': '最高气温 ＞ ℃',
  'growth.limit_minimum': '最低气温 ≤ ℃',
  'growth.limit_mean': '日均温 ＜ ℃',
  'growth.limit_cold': '连续3天日均温 ≤ ℃',
  'growth.limit_wind': '最大风速 ≥ m/s',
  'growth.limit_humidity': '最低空气相对湿度 ＜ %',
  'growth.limit_wet': '土壤相对湿度 ＞ %',
  'growth.limit_dry': '土壤相对湿度 ＜ %',
  'growth.limit_rain': '日降水量 ≥ mm',
  'growth.limit_five_day_rain': '5天累计降水 ≥ mm',
  'growth.departureEarly': '早于方案参考期',
  'growth.departureLate': '晚于方案参考期',
  'growth.departureNormal': '处于方案参考期内',
  'growth.offSeasonTitle': '当前日期处于非种植季，暂无在田地块',
  'growth.offSeasonDesc': '青铜峡制种玉米主生长期为 4～9 月。可拖动下方日期或先切到 2026 模拟季花期查看。',
  'growth.jumpDemoSeason': '切到 2026 模拟季花期示例（07-01）',
  'growth.annualGuideLabel': '周年服务指引',
  'growth.normalPeriod': '方案参考期',
  'growth.coreRisks': '核心风险',
  'growth.serviceFocus': '服务重点',
  'growth.requiredMaterials': '必出材料',
  'growth.targetUsers': '面向用户',
  'growth.stageDistTitle': '当前范围生育期分布',
  'growth.kpiFlowerRisk': '花期时间不匹配',
  'growth.currentStageBadge': '当前阶段',
  'growth.openFlowerDetail': '去花期核定',
  'growth.flowerPlainMissing': '父本或母本缺少花期时间窗，暂无法判定相遇情况，请先补充田间观测。',
  'growth.flowerPlainZero': '父本散粉与母本吐丝日期没有重叠',
  'growth.flowerPlainOverlap': '重叠相遇',
  'growth.flowerGapDays': '错开',
  'growth.clusterDominant': '主导',
  'growth.clusterRiskAlert': '块花期错期',
  'growth.clusterShiftAlert': '块即将变期',
  'growth.annualPlanTitle': '制种玉米周年服务清单',
  'growth.annualPlanSubtitle': '青铜峡 8 阶段方案参考时段、核心气象风险阈值、服务重点与必出材料底座，供生育期监测与提醒直接引用。',
  'growth.leafStage': '叶龄/物候',
  'growth.thresholdSummary': '关键灾害阈值',
  'growth.editPlan': '编辑清单',
  'growth.savePlan': '保存清单',
  'growth.seasonTrackLabel': '母本全生育期',
  'growth.viewSpatial': '空间监测',
  'growth.viewGantt': '生育进程',
  'growth.viewFlowering': '花期分析',
  'growth.viewTowns': '乡镇态势',
  'growth.collapsePanel': '收起面板',
  'growth.expandPanel': '展开面板',
  'growth.resizePanel': '拖动调整右侧面板宽度',
  'growth.searchPlots': '搜索地块或品种',
  'growth.aiAssist': 'AI 助手',
  'growth.aiPromptSpatial': '请结合青铜峡制种玉米当前空间监测态势与选中范围，分析主要生育期进展与近期农气服务重点',
  'growth.aiPromptGantt': '请结合青铜峡制种玉米当前全生育期进程与周年方案参考期对照，分析关键地块进度与下一步关注重点',
  'growth.aiPromptFlowering': '请总结父母本花期日期、重叠情况及观测依据，不推断授粉成功或气象灾害',
  'growth.aiPromptTowns': '请总结所选乡镇的播种进度、生育期构成和观测资料缺口',
  'growth.sourceFieldObserved': '田间实测',
  'growth.sourceManualVerified': '人工核定',
  'growth.sourceOnsetConfirmed': '已确认开始·结束待定',
  'growth.sourceCalendarEstimated': '日历预计',
  'growth.sourcePlanReference': '周年方案参考',
  'growth.removeFilter': '移除筛选',
  'growth.scopeBeforeFilters': '范围概览 · 快捷筛选前',
  'growth.weatherMissing': '气象资料未就绪',
  'growth.flowerNoOverlap': '无花期重叠时段',
  'growth.flowerMissingWindow': '补齐父母本花期后可评估气象风险',
  'growth.flowerScopeHint': '概览统计范围内全部地块，清单显示筛选结果；缺花期日期与缺生育期观测分别统计',
  'growth.ganttMonth': '当前月',
  'growth.ganttRecent': '近期',
  'growth.ganttSeason': '生产季',
  'growth.ganttAll': '全部时段',
  'growth.ganttRange': '进程时间范围',
  'growth.ganttSeasonHint': '生产季显示 3 月 20 日—10 月 20 日，窗外记录可切换“全部时段”查看',
  'growth.ganttMonthHint': '显示所选生产日期所在月份，可调整底部生产日期查看其他月份',
  'growth.ganttFullHint': '显示地块全部记录及周年方案参考日期',
  'growth.sourceDailyArchive': '站点逐日档案',
  'growth.sourceHourlyObs': '站点逐时实况',
  'growth.sourceStationForecast': '站点预报',
  'growth.sourcePlotForecast': '地块格点预报',
  'growth.missingElements': '缺测要素',
  'growth.analysisBaseline': '分析基准日',
  'growth.updateBaseline': '以生产日期更新',
  'growth.weatherStation': '气象站点',
  'growth.chooseStation': '选择已关联站点',
  'growth.weatherTracks': '气象与生长共用日期轴',
  'growth.heat10': '≥10℃活动积温',
  'growth.dailyEvidence': '逐日气象依据',
  'growth.riskDays': '风险天气天数',
  'growth.clearDays': '已核查未触发风险天数',
  'growth.watchDays': '关注天数（计入未触发风险）',
  'growth.missingDays': '资料缺失天数',
  'growth.riskLevel': '配置规则的天气风险等级',
  'growth.unconfiguredRisk': '风险分级未配置',
  'growth.exportPatrol': '导出巡田清单',
  'growth.pinScope': '跨视图保留当前范围',
  'growth.brushScope': '已选地块范围',
  'growth.clearScope': '清除已选范围',
  'growth.brushSelect': '选择地块加入范围',
  'growth.sortFlowering': '花期分析排序',
  'growth.sortRisk': '风险天数优先',
  'growth.sortOverlap': '重叠天数从少到多',
  'growth.sortDifference': '起始差绝对值从大到小',
  'growth.sortMissing': '缺测天数优先',
  'growth.sortTown': '按乡镇',
  'growth.dailyCountsHint': '花期重叠只描述时间匹配，不代表授粉成功；气象灾害由灾害监测评估负责',
  'growth.archiveMissingHint': '逐日档案不含历史风、湿度及土壤墒情，缺失数据保留未知',
  'growth.analysisRetry': '重试分析',
  'growth.analysisLoading': '正在加载逐日依据…',
  'growth.locator': '地块位置',
  'growth.inspectDay': '核查日期',
  'growth.thresholds': '阶段阈值',
  'growth.forecastIssue': '预报批次',
  'growth.analysisVersion': '依据版本',
  'growth.endpointObserved': '实心端点为已观测，空心端点待田间核实',
  'growth.baselineMismatch': '气象汇总按分析基准日计算；可更新基准日以匹配当前生产日期',
  'growth.flower_risk_days_warn': '关注等级风险天数（留空不启用）',
  'growth.flower_risk_days_high': '高风险等级风险天数（留空不启用）',
  'growth.flower_clear_days_min': '最少已核查未触发风险天数（留空不启用）',
  'growth.brushPlots': '框选地块行',
  'growth.heatUnit': '℃·d',
  'growth.analysisSettings': '分析设置',
  'growth.noAssociatedStation': '暂无已确认的关联站点',
  'growth.sourceMissing': '资料缺失',
  'growth.ganttTitle': '全生育期进程甘特图',
  'growth.ganttSubtitle': '横向对照各地块田间实测、日历预计与周年方案参考期；点击任意地块展开右侧详情面板',
  'growth.ganttShowReference': '周年方案参考期',
  'growth.ganttCollapseAll': '折叠分组',
  'growth.ganttExpandAll': '展开分组',
  'growth.ganttClickInspect': '点击地块展开右侧详情',
  'growth.ganttSharedRefHint': '拔节期与大喇叭口期共用 6 月周年方案参考时段，按真实重叠参考轨并列呈现',
  'growth.floweringTitle': '父母本花期时间匹配',
  'growth.floweringSubtitle': '比较父本散粉与母本吐丝日期、重叠天数和观测依据，选择地块进行人工核定',
  'growth.flowerOutcomeLabel': '实际授粉效果',
  'growth.flowerOutcomePending': '待田间核实',
  'growth.flowerWxRiskLabel': '授粉气象风险',
  'growth.flowerMatchLabel': '花期时间匹配',
  'growth.flowerDailyPendingHint': '逐日授粉气象风险暂不可用；当前展示花期重叠情况，已有区间气象资料时显示核查结果',
  'growth.townsTitle': '乡镇态势统计驾驶舱',
  'growth.townsTabOverview': '乡镇进度与风险',
  'growth.townsTabWeather': '阶段气象明细',
  'growth.townRiskCol': '风险与待办',
  'growth.townLeadPrefix': '主导：',
  'growth.townRiskTag': '花期风险',
  'growth.townImminentTag': '5天内转换',
  'growth.townAllNormal': '正常',
  'growth.exportTowns': '导出乡镇汇总',
  'growth.exportStageStats': '导出阶段统计',
  'growth.allTowns': '全部乡镇',
  'growth.searchStagePlot': '搜索地块名称、编号或品种…',
  'growth.statsAsOf': '截至 {day} · v{version}',
  'growth.statsUnavailableSummary': '{count} 块地暂无已确认关联站点',
  'growth.statsRowSummary': '共 {total} 条（当前 {shown}）',
  'growth.statsPagePrev': '上一页',
  'growth.statsPageNext': '下一页',
  'growth.statsEmptyFilter': '当前筛选下暂无匹配的阶段统计。',
  'growth.statsBasisLabel': '统计口径',
  'growth.townsSubtitle': '按乡镇汇总在田面积、播种进度、生育期构成与气象风险态势；点击乡镇直接下钻至空间监测',
  'growth.townsDrillAction': '定位地图',
  'growth.plotCountMeta': '块地',
  'growth.searchKeyword': '关键词',
  'growth.guideToggle': '指引',
  'growth.sourceShortObserved': '实测',
  'growth.sourceShortVerified': '核定',
  'growth.sourceShortOnset': '已始待终',
  'growth.sourceShortCalendar': '日历预计',
  'growth.sourceShortPlan': '方案参考',
  'growth.sourceShortMissing': '缺失',
  'growth.legendStyleLabel': '条形样式：',
  'growth.weatherTemp': '气温',
  'growth.weatherRain': '降水',
  'growth.weatherToggle': '气象曲线',
  'growth.noFutureForecast': '暂无未来预报',
  'growth.obsDate': '观测日期',
  'growth.cancelEdit': '取消',
  'growth.weatherBoardShort': '气象看板',
  'growth.stageWeatherShort': '本阶段气象',
  'growth.heatShort': '≥10℃积温',
  'growth.rainShort': '累计降水',
  'growth.hotDaysShort': '高温日数',
  'growth.evOverlap': '重叠',
  'growth.evRisk': '风险',
  'growth.evClear': '未触发',
  'growth.evMissing': '缺测',
  'growth.evMissingShort': '缺',
  'growth.elem_tmax': '最高温',
  'growth.elem_tmin': '最低温',
  'growth.elem_tmean': '日均温',
  'growth.elem_cold': '连续低温',
  'growth.elem_rain': '日降水',
  'growth.elem_five_day_rain': '5日降水',
  'growth.elem_wind': '风速',
  'growth.elem_humidity': '湿度',
  'growth.elem_soil_moisture': '土壤墒情',
  'growth.reminderExpected': '预计 {date} 进入 {stage}',
  'growth.reminderDaysRemaining': '还有 {days} 天',
  'growth.reminderToday': '今日转期',
  'growth.reminderBasisLabel': '预计依据',
  'growth.reminderBasisCalendar': '地块日历',
  'growth.reminderBasisManual': '人工核定',
  'growth.reminderBasisPlan': '周年方案参考',
  'growth.reminderRisksLabel': '阶段主要风险',
  'growth.reminderFocusLabel': '服务重点',
  'growth.reminderStatusLabel': '处理状态',
  'growth.reminderPending': '待处理',
  'growth.includedPlotsScope': '已纳入地块态势',
  'growth.townStageAreaCol': '当前阶段面积构成',
  'growth.townImminentAreaCol': '即将转期面积',
  'growth.townWatchScopeNote': '当前阶段面积构成按所选亲本统计；即将转期面积按地块合并父母本去重计一次',
  'gov.landIdle': '非种植季',
  'gov.landPlanted': '在田',
  'gov.tplAdd': '新建模板',
  'gov.tplEdit': '编辑模板',
  'gov.tplLoading': '正在加载服务模板…',
  'gov.tplEmpty': '暂无服务产品模板',
  'gov.tplSelectHint': '请在左侧选择一个服务模板查看或编辑配置',
  'gov.tplReportType': '产品类型',
  'gov.tplStatus': '启用状态',
  'gov.tplStatusEffective': '生效中',
  'gov.tplStatusDraft': '草稿',
  'gov.tplStatusDisabled': '已停用',
  'gov.tplVariablesTitle': '变量字典',
  'gov.tplVarKey': '变量键',
  'gov.tplVarLabel': '中文名称',
  'gov.tplVarDefault': '默认值',
  'gov.tplVarRequired': '必填',
  'gov.tplVarOptional': '可选',
  'gov.tplAddVar': '添加变量',
  'gov.tplRemove': '删除',
  'gov.tplSectionsTitle': '模板章节正文',
  'gov.tplSectionCode': '章节编码',
  'gov.tplSectionTitle': '章节标题',
  'gov.tplSectionBody': '章节模板正文',
  'gov.tplAddSection': '添加章节',
  'gov.tplMoveUp': '上移',
  'gov.tplMoveDown': '下移',
  'gov.tplPreviewTitle': '变量试填与预览',
  'gov.tplPreviewMissing': '缺少必填变量，生成将被阻断：{fields}',
  'gov.tplPreviewPlaceholder': '输入 {field} 示例内容',
  'gov.tplCreateTitle': '新建服务产品模板',
  'gov.tplIdLabel': '模板编号（可选，留空自动生成）',
  'gov.tplVersionLabel': '版本号',
  'gov.tplNameLabel': '模板名称',
  'gov.tplSaved': '服务产品模板已保存',
  'gov.tplValidationName': '请填写模板名称和产品类型',
  'gov.tplValidationSections': '请至少保留一个包含编码、标题和正文的章节',
  'gov.tplValidationVars': '变量键不能为空且不能重复',
  'gov.tplSectionSummary': '{sections} 个章节 · {required} 个必填变量',
  'unit.windSpeed': 'm/s',
  'unit.precipitation': 'mm',
  'layer.button': '图层',
  'plot.stationShort': '站点',
  'plot.forecastShort': '预报',
  'plot.riskShort': '风险',
  'map.zoomIn': '放大',
  'map.zoomOut': '缩小',
  'map.resetView': '复位全览',
  'grid.loadFailed': '预报网格加载失败',
  'grid.windLoadFailed': '风流场加载失败',
  'risk.loadFailed': '地块灾害风险研判失败',
  'panel.obsLoadFailed': '站点实况序列加载失败',
  'panel.obsBadge': '历史实况',
  'panel.fcstBadge': '未来预报',
  'layer.sectionBaseMap': '底图样式',
  'layer.sectionMetrics': '显示指标',
  'layer.sectionOverlays': '地图图层',
  'layer.sectionGridExtras': '预报网格要素',
  'layer.sectionClipRegion': '显示范围',
  'workbench.pullUpDetails': '上拉查看折线图与研判',
  'workbench.collapseDetails': '收起面板',
  'workbench.expandSheet': '展开高度',
  'workbench.restoreSheet': '恢复默认高度',
  'workbench.clearSearch': '清除搜索',
  'legend.stations': '站点',
  'legend.plots': '地块',
  'panel.collapse': '收起图表',
  'panel.expandChart': '放大图表',
  'panel.riskPeak24h': '24h峰值',
  'module.placeholderBadge': '待建设',
  'module.placeholderScopeLabel': '规划内容：',
  'module.placeholderHint': '当前已预留模块外壳，可继续在右侧对话框中开展查询与协作',
  'module.growthMonitor.navTitle': '生育期监测',
  'module.growthMonitor.pageTitle': '生育期监测',
  'module.growthMonitor.pageSubtitle': '地块阶段、父母本进程、花期时间匹配、阶段气象统计与转换提醒。',
  'module.growthMonitor.scope': '地块阶段、父母本进程、花期时间匹配、阶段气象统计与转换提醒',
  'module.disasterAssess.navTitle': '灾害监测评估',
  'module.disasterAssess.pageTitle': '灾害监测评估',
  'module.disasterAssess.pageSubtitle': '风险分布、阈值触发、灾害事件、灾后影响评估。',
  'module.disasterAssess.scope': '风险分布、阈值触发、灾害事件、灾后影响评估',
  'module.farmingGuide.navTitle': '农事作业指导',
  'module.farmingGuide.pageTitle': '农事作业指导',
  'module.farmingGuide.pageSubtitle': '播种、防冻、灌溉、去雄授粉、抢收晾晒的措施与窗口。',
  'module.farmingGuide.scope': '播种、防冻、灌溉、去雄授粉、抢收晾晒的措施与窗口',
  'products.tabReview': '审签发布',
  'products.tabStageAnalysis': '阶段分析与生产总结',
  'products.tabMaterialGen': '材料生成',
  'products.tabHistoryArchive': '历史档案',
  'products.tabServiceStats': '服务统计',
  'products.stageAnalysis.subtitle': '按生育阶段开展气象条件复盘与生产总结分析。',
  'products.stageAnalysis.scope': '阶段气象复盘、长势与产量影响分析、生产总结报告',
  'products.materialGen.subtitle': '基于模板与实况预报数据一键组装专题服务材料。',
  'products.materialGen.scope': '专题材料起草、专题图装配、知识依据自动引用',
  'products.historyArchive.subtitle': '检索历次已签发的服务产品、历史版本与导出记录。',
  'products.historyArchive.scope': '历史专报查询、签发版本追溯、归档导出管理',
  'products.serviceStats.subtitle': '统计各周期服务产品发布频次、覆盖对象与时效表现。',
  'products.serviceStats.scope': '发布量统计、渠道触达率、审签时效与服务覆盖分析',
  'config.navTitle': '业务配置',
  'config.pageTitle': '业务配置',
  'config.pageSubtitle': '地块档案、周年方案、规则阈值、服务对象、模板和渠道配置。',
  'config.tabArchive': '地块档案',
  'config.tabKnowledge': '知识库',
  'config.tabRules': '规则阈值',
  'config.tabTemplates': '模板配置',
  'config.tabAnnualPlan': '周年方案',
  'config.tabServiceTargets': '服务对象',
  'config.tabChannels': '渠道配置',
  'config.annualPlan.subtitle': '维护制种玉米全生育期周年气象服务方案与关键节点计划。',
  'config.annualPlan.scope': '周年服务日历、分阶段服务任务、关键生育期提醒计划',
  'config.serviceTargets.subtitle': '维护制种企业、合作社、基地负责人及订阅接收名单。',
  'config.serviceTargets.scope': '服务对象名录、地块归属关系、订阅主题与接收人配置',
  'config.channels.subtitle': '配置服务产品发布渠道、推送模板与回执策略。',
  'config.channels.scope': '门户发布、短信推送、微信/政务渠道及分发参数配置',
  'collab.audienceGroupLabel': '目标服务对象',
  'collab.audienceMeteorology': '气象业务',
  'collab.audienceAgriculture': '农业部门',
  'collab.audienceGrower': '种植户/企业',
  'collab.pinnedContextLabel': '已锁定：{label}',
  'collab.candidateContextLabel': '当前浏览：{label}',
  'collab.globalContextLabel': '全局问答（未锁定页面对象）',
  'collab.attachCandidate': '关联本轮',
  'collab.dismissCandidate': '关闭当前页提示',
  'collab.unbindContext': '解除上下文锁定',
  'collab.switchToCurrentPage': '切换为当前页：{label}',
  'collab.quickProductCheck': '核对草稿与事实依据',
  'collab.quickProductCheckPrompt': '请核对当前产品章节与已保存的评估事实、规则阈值和审核声明是否一致，并指出缺漏。',
  'collab.quickProductGrower': '改写为种植户口吻',
  'collab.quickProductGrowerPrompt': '请将当前章节改写为种植户/企业可执行口吻（结论+动作+时间窗口），并通过 propose_product_section_patch 提交修改建议。',
  'collab.quickProductDeriveAgri': '同源派生农业决策版',
  'collab.quickProductDeriveAgriPrompt': '请基于当前源产品同源派生农业部门决策版草稿（调用 generate_service_product_draft 并保留同源事实与附图）。',
  'collab.quickWeatherExplain': '解读当前视图',
  'collab.quickWeatherExplainPrompt': '请结合当前选中对象的实况/预报数据与生育期特征，解读关键气象信号及农事影响。',
  'collab.quickWeatherDraft': '基于当前视图起草专报',
  'collab.quickWeatherDraftPrompt': '请基于当前选中对象及其最新确定性风险研判起草农业气象服务专报初稿。',
  'proposal.cardTitle': 'AI 章节修改建议',
  'proposal.metaSummary': '{id} · lock {lock} · {status}',
  'proposal.statusPending': '待处理',
  'proposal.statusStaged': '已采纳（未保存）',
  'proposal.statusSaved': '已保存 · v{version}',
  'proposal.statusRejected': '已拒绝',
  'proposal.statusStale': '已过期',
  'proposal.openInReview': '在审签台对比查看',
  'proposal.reject': '拒绝建议',
  'proposal.stageToEditor': '采纳到编辑器（未保存）',
  'proposal.overwriteLocalAndStage': '放弃本地修改并采纳',
  'proposal.forceAdoptWithoutBaseline': '已核对，强制覆盖到编辑器',
  'proposal.copySuggestion': '复制建议正文',
  'proposal.copied': '已复制',
  'proposal.currentEditorLabel': '当前编辑器正文',
  'proposal.aiSuggestedLabel': 'AI 建议正文',
  'proposal.localConflictWarn': '在等待建议期间本地正文已发生未保存修改（冲突保护），请先对比核对，禁止静默覆盖。',
  'proposal.missingBaselineWarn': '该建议缺少可信的正文基线摘要，已禁止普通一键采纳；请先对比核对，确认无误后再手动覆盖或复制。',
  'proposal.staleWarn': '服务端版本或审签状态已变更，当前建议已过期，禁止一键采纳。',
  'proposal.stagedNotice': '已采纳到本地编辑器（尚未保存），请核对后点击「保存草稿」正式提交。',
  'proposal.savedNotice': '已随产品版本 v{version}（lock {lock}）保存生效。',
  'products.aiPolish': 'AI 润色',
  'products.aiFactCheck': 'AI 核对依据',
  'products.aiGrowerTone': '转种植户口吻',
  'products.aiPolishPrompt': '请润色当前章节表达使其更精炼规范（不得改动气象数值与事实依据），并通过 propose_product_section_patch 提交修改建议。',
  'products.aiFactCheckPrompt': '请逐项核对当前章节正文与已保存的评估事实、规则阈值和知识引用是否一致。',
  'products.aiGrowerTonePrompt': '请将当前章节改写为种植户可执行短讯口吻（结论+措施+具体时间窗口），并通过 propose_product_section_patch 提交修改建议。',
  'products.deriveAgriculture': '同源派生农业版',
  'products.deriveGrower': '同源派生种植户版',
  'products.derivePrompt': '请基于源产品 {sourceId} 同源派生「{audience}」版本草稿：调用 generate_service_product_draft，显式传入 source_product_id="{sourceId}" 与 audience="{audienceCode}"，按目标对象口吻重写模板变量，严禁篡改原产品的评估事实、专题图与知识引用。',
  'products.derivedFrom': '同源派生自 {id}',
  'products.localDraftRecovered': '已自动恢复上次未保存的本地编辑草稿（含 {count} 条已采纳待保存的 AI 建议），可继续编辑、放弃恢复或立即保存草稿。',
  'products.localDraftStale': '检测到基于旧版本（lock {lock}）的本地未保存草稿，当前保留服务端最新正文，核对后可清除旧草稿。',
  'products.discardLocalDraft': '放弃本地草稿',
  'products.remoteUpdatedBanner': '检测到服务端已更新至新版本（lock {lock}），当前保留你的未保存编辑。',
  'products.reloadServerVersion': '加载服务端最新版',
  'products.unsavedBadge': '本地未保存',
  'disaster.workspaceTabsLabel': '灾害监测工作区',
  'disaster.workspace.monitoring': '风险监测',
  'disaster.workspace.events': '灾情核实与评估',
  'disaster.viewTabsLabel': '风险监测视图',
  'disaster.view.map': '风险地图',
  'disaster.view.list': '双轨触发清单',
  'disaster.view.towns': '乡镇汇总',
  'disaster.runScan': '执行扫描',
  'disaster.scanning': '扫描中…',
  'disaster.noScansOption': '暂无扫描批次',
  'disaster.scenarioClockBadge': '场景 {scenario} · {time}',
  'disaster.forecast15dNotice': '已选未来 15 天预报：当前上游资料覆盖有限，超期部分按“资料不足”提示。',
  'disaster.crossStageBadge': '跨阶段',
  'disaster.approachingUnconfigured': '接近阈值：未配置',
  'disaster.filter.batch': '扫描批次',
  'disaster.filter.track': '轨道',
  'disaster.filter.forecastWindow': '预报时段',
  'disaster.filter.obsWindow': '实况时段',
  'disaster.filter.hazard': '灾种',
  'disaster.filter.town': '乡镇',
  'disaster.filter.level': '等级',
  'disaster.filter.landStatus': '在田状态',
  'disaster.filter.allOption': '全部',
  'disaster.track.all': '全部轨道',
  'disaster.track.forecast': '预报',
  'disaster.track.observation': '实况',
  'disaster.window.fc72': '未来3天',
  'disaster.window.fc168': '未来7天',
  'disaster.window.fc360': '未来15天',
  'disaster.window.obs24': '近24小时',
  'disaster.window.obs72': '近3天',
  'disaster.window.obs168': '近7天',
  'disaster.hazard.heat_stress': '高温热害',
  'disaster.hazard.low_temperature': '低温冷害/冻害',
  'disaster.hazard.early_frost': '早霜',
  'disaster.hazard.continuous_rain': '连阴雨',
  'disaster.hazard.heavy_rain': '暴雨',
  'disaster.hazard.high_wind': '大风',
  'disaster.hazard.wind_rain_lodging': '风雨倒伏',
  'disaster.hazard.drought': '干旱',
  'disaster.level.critical': '极高风险',
  'disaster.level.high': '高风险',
  'disaster.level.moderate': '中风险',
  'disaster.level.low': '低风险',
  'disaster.level.none': '无风险',
  'disaster.level.insufficient': '资料不足',
  'disaster.level.preSowing': '播前/未播',
  'disaster.level.notApplicable': '不适用',
  'disaster.tier.exceeded': '超过',
  'disaster.tier.met': '达到',
  'disaster.tier.approaching': '接近',
  'disaster.tier.notMet': '未达',
  'disaster.tier.insufficient': '资料不足',
  'disaster.land.sown': '已播在田',
  'disaster.land.notSown': '未播',
  'disaster.land.sowingUnconfirmed': '播期待核实',
  'disaster.land.harvested': '已收获',
  'disaster.land.fallow': '休耕',
  'disaster.scanStatus.pending': '待执行',
  'disaster.scanStatus.running': '运行中',
  'disaster.scanStatus.completed': '已完成',
  'disaster.scanStatus.partial': '部分完成',
  'disaster.scanStatus.failed': '失败',
  'disaster.scanStatus.timedOut': '已超时',
  'disaster.scanStatus.cancelled': '已取消',
  'disaster.map.legendLabel': '地块风险图例',
  'disaster.map.hazardCountBadge': '{count} 类灾种',
  'disaster.list.observationTitle': '实况已达阈值清单',
  'disaster.list.observationHint': '基于气象实况已满足阈值，用于后续灾情核实与影响评估。',
  'disaster.list.forecastTitle': '预报将达到阈值清单',
  'disaster.list.forecastHint': '基于预报预计满足阈值，用于提前防御与作业窗口调整。',
  'disaster.list.emptyTrack': '当前筛选条件下该轨道暂无触发记录。',
  'disaster.col.plot': '地块',
  'disaster.col.stage': '生育期',
  'disaster.col.hazard': '灾种 / 规则',
  'disaster.col.levelTier': '等级 / 档位',
  'disaster.col.metric': '峰值 / 依据',
  'disaster.col.window': '触发时段',
  'disaster.col.actions': '操作',
  'disaster.action.inspect': '查看',
  'disaster.action.openFarming': '农事窗口',
  'disaster.action.draftBrief': '单页简报',
  'disaster.filter.scenario': '演示场景',
  'disaster.scenario.liveOption': '真实业务数据',
  'disaster.scenario.panoramicTag': '【全景】',
  'disaster.scenario.singleTag': '【单块】',
  'disaster.warning.barLabel': '官方气象预警',
  'disaster.warning.countBadge': '生效预警 {count} 条',
  'disaster.warning.mockBadge': '演示模拟',
  'disaster.warning.granularityHint': '县级码 {code} 匹配',
  'disaster.warning.granularityNotice': '当前按县级行政区（{code}）匹配关联地块，尚未做乡镇码或预警面空间叠加',
  'disaster.warning.draftAction': '起草影响研判说明',
  'disaster.warning.drafted': '已写入草稿',
  'disaster.warning.expand': '展开详情',
  'disaster.warning.collapse': '收起',
  'disaster.warning.areaLabel': '影响区域',
  'disaster.warning.timeLabel': '生效时段',
  'disaster.warning.affectedPlots': '关联地块：{count} 块',
  'disaster.warning.noStageData': '暂未加载生育期分布',
  'disaster.warning.loadFailed': '预警加载失败：{message}',
  'disaster.warning.severity.red': '红色',
  'disaster.warning.severity.orange': '橙色',
  'disaster.warning.severity.yellow': '黄色',
  'disaster.warning.severity.blue': '蓝色',
  'disaster.warning.severity.unknown': '未知',
  'disaster.warning.mockPromptTag': '【演练模拟预警，非真实官方发布】',
  'disaster.warning.draftPrompt': '{mockTag}请结合以下气象预警与关联地块生育期分布，起草青铜峡制种玉米农业影响说明与防御建议草稿（仅作草稿，勿自动签发）：\n标题：{headline}\n级别：{severity}\n区域：{area}\n时段：{issuedAt} ~ {expiresAt}\n关联地块：{plotCount} 块（{stages}）\n正文：{content}',
  'disaster.brief.draftPrompt': '请基于以下单条风险阈值触发记录，起草一页式阈值触发简报草稿（仅作草稿，供人工复核）：\n轨道：{track}\n地块：{plot}（{plotId}，{town}）\n生育期：{stage}\n灾种：{hazard}\n命中规则：{rule}\n有效等级/档位：{level} / {tier}\n原规则等级：{originalLevel}\n人工复核：{reviewStatus}\n判定依据：{detail}',
  'disaster.action.openGrowth': '核对生育期',
  'disaster.inspector.ariaLabel': '地块风险详情面板',
  'disaster.inspector.title': '地块风险概览',
  'disaster.inspector.empty': '点击地图地块或触发清单中的地块查看评估概览。',
  'disaster.inspector.area': '申报面积',
  'disaster.inspector.noAssessments': '当前轨道下该地块暂无评估记录。',
  'disaster.inspector.triggeredSummary': '已触发 {triggered} 项 · 接近 {approaching} 项',
  'disaster.placeholder.towns': '乡镇风险汇总宽表与专题图导出将在切片 S2 补齐。',
  'disaster.placeholder.events': '灾情人工核实台账与模板 B 评估草稿将在切片 S4 补齐。',
  'disaster.placeholder.inspectorDetail': '逐项规则依据对照、人工复核与历史回查将在切片 S2 补齐。',
  'disaster.error.loadScan': '加载风险扫描批次失败。',
  'disaster.error.runScan': '执行风险扫描失败。',
  'disaster.error.serviceUnavailable': '风险扫描服务尚未就绪。',
  'disaster.retryFailed': '重试失败项（{count}）',
  'disaster.retryingFailed': '重试中…',
  'disaster.error.retryFailed': '失败地块重试失败。',
  'disaster.towns.policyHint': '基于冻结地块档案去重汇总，不做按面积占比降档；并列展示最高风险等级、各等级块数/面积/占比与未评估面积。',
  'disaster.towns.observationTitle': '实况乡镇风险汇总',
  'disaster.towns.forecastTitle': '预报乡镇风险汇总',
  'disaster.towns.empty': '当前筛选条件下暂无乡镇汇总数据。',
  'disaster.towns.colTown': '乡镇',
  'disaster.towns.colHighest': '最高等级',
  'disaster.towns.colTotal': '总计',
  'disaster.towns.colAssessed': '已评估',
  'disaster.towns.colUnassessed': '未评估/缺测',
  'disaster.towns.colPreSowing': '播前/未播',
  'disaster.towns.colNotApplicable': '不适用',
  'disaster.towns.colHazards': '涉及灾种',
  'disaster.towns.colStages': '涉及生育期',
  'disaster.towns.exportMap': '导出风险专题图',
  'disaster.towns.exportingMap': '制图中…',
  'disaster.towns.exportError': '导出风险专题图失败。',
  'disaster.towns.exportNoData': '当前轨道暂无可用于出图的评估或未评估地块。',
  'disaster.towns.downloadMap': '下载 PNG',
  'disaster.towns.closePreview': '关闭预览',
  'disaster.towns.plotCountUnit': '{count} 块',
  'disaster.towns.mapTitle': '青铜峡市制种玉米{track}风险分布图',
  'disaster.inspector.tabCurrent': '当前批次',
  'disaster.inspector.tabHistory': '历史回查',
  'disaster.inspector.tabsLabel': '地块详情标签',
  'disaster.inspector.station': '代表站',
  'disaster.inspector.variety': '品种',
  'disaster.inspector.landStatus': '在田状态',
  'disaster.inspector.loadingDetail': '正在加载不可变评估快照…',
  'disaster.inspector.loadDetailError': '加载评估快照失败。',
  'disaster.inspector.demoParamNotice': '当前快照采用演示参数（未核定）。',
  'disaster.inspector.missingElements': '缺失要素：{items}',
  'disaster.inspector.rulesHeading': '逐项规则依据对照',
  'disaster.inspector.noRules': '该阶段区间无适用规则评估记录。',
  'disaster.inspector.peak': '峰值 {value}',
  'disaster.inspector.durationHours': '持续 {hours} 小时',
  'disaster.inspector.durationDays': '持续 {days} 天',
  'disaster.inspector.sourceRef': '规则出处',
  'disaster.inspector.assumptions': '待核定假设说明',
  'disaster.inspector.advisory': '参考提示条件',
  'disaster.inspector.archiveHeading': '复算输入归档',
  'disaster.inspector.archiveUri': '归档 URI',
  'disaster.inspector.archiveNone': '该快照未关联不可变输入归档。',
  'disaster.inspector.reviewHeading': '人工复核',
  'disaster.inspector.reviewStatus': '复核结论',
  'disaster.inspector.overrideLevel': '调整后等级',
  'disaster.inspector.reviewComment': '复核意见',
  'disaster.inspector.reviewCommentPlaceholder': '填写现场核查依据或调整说明',
  'disaster.inspector.submitReview': '提交复核',
  'disaster.inspector.submittingReview': '提交中…',
  'disaster.inspector.reviewSaved': '复核记录已追加至不可变快照。',
  'disaster.inspector.reviewError': '提交人工复核失败。',
  'disaster.inspector.overrideRequired': '选择调整等级时必须指定目标风险等级。',
  'disaster.inspector.reviewHistory': '复核留痕',
  'disaster.inspector.noReviewHistory': '暂无人工复核记录。',
  'disaster.inspector.historyEmpty': '该地块暂无历史风险评估快照。',
  'disaster.inspector.historyLoading': '正在加载历史评估…',
  'disaster.inspector.historyError': '加载历史评估失败。',
  'disaster.inspector.historyRefresh': '刷新',
  'disaster.inspector.viewingHistorical': '当前查看历史快照 {id}',
  'disaster.proof.provenTriggered': '已证触发',
  'disaster.proof.provenNotTriggered': '已证未触发',
  'disaster.proof.insufficient': '资料不足',
  'disaster.review.unreviewed': '未复核',
  'disaster.review.confirmed': '已确认',
  'disaster.review.overridden': '已调整',
  'disaster.review.originalLevel': '原规则等级：{level}',
  'disaster.review.rejected': '不成立',
  'disaster.action.registerEvent': '发起灾情登记',
  'disaster.action.registeringEvent': '登记中…',
  'disaster.events.defaultTriggerTitle': '{plot}{hazard}灾情核实',
  'disaster.events.defaultWarningTitle': '{headline}灾情核实',
  'disaster.eventStatus.pending_verification': '待核实',
  'disaster.eventStatus.verifying': '核实中',
  'disaster.eventStatus.verified': '已核实',
  'disaster.eventStatus.assessed': '已评估',
  'disaster.eventStatus.closed': '已归档',
  'disaster.eventStatus.dismissed': '已排除',
  'disaster.eventSource.scan': '实况触发',
  'disaster.eventSource.warning': '官方预警',
  'disaster.eventSource.manual': '人工补录',
  'disaster.verifyStatus.pending': '待核实',
  'disaster.verifyStatus.confirmed_affected': '确认受灾',
  'disaster.verifyStatus.not_affected': '未受灾',
  'disaster.severity.none': '未定级',
  'disaster.severity.light': '轻度',
  'disaster.severity.moderate': '中度',
  'disaster.severity.severe': '重度',
  'disaster.events.ledgerTitle': '灾情事件台账',
  'disaster.events.filterStatus': '事件状态',
  'disaster.events.filterHazard': '灾种',
  'disaster.events.newManual': '新建人工事件',
  'disaster.events.cancelNew': '取消',
  'disaster.events.createSubmit': '创建事件',
  'disaster.events.creating': '创建中…',
  'disaster.events.fieldTitle': '事件标题',
  'disaster.events.fieldTitlePlaceholder': '例如：7月18日高温热害灾情核实',
  'disaster.events.fieldHazard': '灾害类型',
  'disaster.events.fieldNote': '初步情况说明',
  'disaster.events.fieldNotePlaceholder': '选填：基层上报或过程简述',
  'disaster.events.fieldPlots': '关联地块',
  'disaster.events.titleRequired': '请先填写事件标题',
  'disaster.events.emptyLedger': '当前筛选条件下暂无灾情事件',
  'disaster.events.loadingList': '正在加载灾情台账…',
  'disaster.events.loadingDetail': '正在加载事件详情…',
  'disaster.events.selectPrompt': '请从左侧台账选择事件，开展逐地块核实与模板 B 评估起草',
  'disaster.events.plotProgress': '已核实 {verified}/{total} 块',
  'disaster.events.affectedAreaSummary': '确认受灾 {area} 亩',
  'disaster.events.productBadge': '关联产品 {id}',
  'disaster.events.refresh': '刷新',
  'disaster.events.errorLoad': '加载灾情事件失败',
  'disaster.events.errorCreate': '发起灾情登记失败',
  'disaster.verify.sectionTitle': '逐地块人工核实',
  'disaster.verify.statusLabel': '事件状态',
  'disaster.verify.updateStatus': '更新状态',
  'disaster.verify.statusUpdated': '事件状态已更新',
  'disaster.verify.evidenceTitle': '冻结实况证据摘要',
  'disaster.verify.evidenceEmpty': '暂无冻结证据摘要',
  'disaster.verify.summaryConfirmedPlots': '确认受灾地块',
  'disaster.verify.summaryConfirmedArea': '确认受灾面积',
  'disaster.verify.summaryTotalArea': '关联总面积',
  'disaster.verify.muUnit': '{value} 亩',
  'disaster.verify.plotCountUnit': '{count} 块',
  'disaster.verify.addPlotLabel': '补充关联地块',
  'disaster.verify.addPlotPlaceholder': '选择要补充的地块',
  'disaster.verify.addPlotBtn': '加入核实清单',
  'disaster.verify.emptyPlots': '该事件暂未关联地块，可从上方补充地块后核实',
  'disaster.verify.fieldStatus': '核实结论',
  'disaster.verify.fieldArea': '实际受灾面积（亩）',
  'disaster.verify.areaCapHint': '上限 {max} 亩（不超过地块申报面积）',
  'disaster.verify.areaExceedsError': '实际受灾面积不能超过地块申报面积（{max} 亩）',
  'disaster.verify.areaNegativeError': '实际受灾面积不能小于 0',
  'disaster.verify.fieldSeverity': '受灾程度',
  'disaster.verify.fieldNotes': '现场核实备注',
  'disaster.verify.fieldNotesPlaceholder': '填写田间抽查情况、授粉结实或倒伏比例等',
  'disaster.verify.savePlot': '保存核实',
  'disaster.verify.savingPlot': '保存中…',
  'disaster.verify.removePlot': '移除地块',
  'disaster.verify.plotSaved': '地块核实已保存',
  'disaster.verify.plotRemoved': '已从事件移除该地块',
  'disaster.verify.verifiedMeta': '核实人：{user} · {time}',
  'disaster.verify.unverifiedMeta': '尚未人工核实',
  'disaster.verify.revisionTrail': '修改轨迹（{count} 条）',
  'disaster.verify.errorSave': '保存地块核实失败',
  'disaster.draft.sectionTitle': '模板 B 灾害影响评估草稿',
  'disaster.draft.generateBtn': '自动起草',
  'disaster.draft.regenerateBtn': '重新生成草稿',
  'disaster.draft.generating': '起草中…',
  'disaster.draft.generatedAt': '草稿生成时间：{time}',
  'disaster.draft.autoGroupTitle': '自动起草区（第 1～3 节）',
  'disaster.draft.autoGroupHint': '基于已核实灾情与冻结实况证据自动汇总（只读）',
  'disaster.draft.autoEmpty': '点击“自动起草”汇总第 1～3 节事实草稿',
  'disaster.draft.manualGroupTitle': '人工核定区（第 4～5 节）',
  'disaster.draft.manualPreserveHint': '重新起草不会覆盖人工内容',
  'disaster.draft.section4Label': '第 4 节：产量与品质影响',
  'disaster.draft.section4Placeholder': '填写结实率、千粒重、发芽率等产量与制种品质影响核定',
  'disaster.draft.section5Label': '第 5 节：田间恢复与补救措施',
  'disaster.draft.section5Placeholder': '填写灌水降温、叶面追肥、排涝扶正或病虫防控等恢复措施',
  'disaster.draft.saveManualBtn': '保存人工核定内容',
  'disaster.draft.savingManual': '保存中…',
  'disaster.draft.manualSaved': '第 4～5 节人工核定内容已保存',
  'disaster.draft.forecastGroupTitle': '预报自动起草区（第 6 节）',
  'disaster.draft.needsReviewBadge': '需业务人员复核',
  'disaster.draft.forecastEmpty': '点击“自动起草”由预报轨生成后续天气趋势与二次风险提示',
  'disaster.draft.originAuto': '自动起草',
  'disaster.draft.originManual': '人工核定',
  'disaster.draft.originForecast': '预报起草',
  'disaster.draft.submitBtn': '送入审签',
  'disaster.draft.submitting': '提交中…',
  'disaster.draft.manualRequiredError': '请先填写第 4 节与第 5 节人工核定内容后再送入审签',
  'disaster.draft.submitSuccess': '已生成草稿（{productId}），待产品模块审核签发',
  'disaster.draft.openProductBtn': '前往产品模块审核',
  'disaster.draft.errorDraft': '生成模板 B 草稿失败',
  'disaster.draft.errorSubmit': '送入审签失败',
}
